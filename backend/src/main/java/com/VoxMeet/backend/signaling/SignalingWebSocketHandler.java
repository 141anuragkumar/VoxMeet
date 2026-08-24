package com.VoxMeet.backend.signaling;

import com.VoxMeet.backend.security.ParticipantTokenUtil;
import com.VoxMeet.backend.service.TranslationResult;
import com.VoxMeet.backend.service.TranslationService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.net.URI;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

// UPDATED for live-translate:
//   1. "existing-peers" / "peer-joined" now include each participant's
//      spokenLanguage (from their token), not just displayName.
//   2. "translate-request" now carries a "sourceParticipantId" — since a
//      listener in a group call may be auto-translating audio from
//      MULTIPLE speakers at once, the response must say WHICH speaker's
//      audio it belongs to, or the frontend can't route the translated
//      audio to the right video tile.
@Component
public class SignalingWebSocketHandler extends TextWebSocketHandler {

    private final RoomRegistry roomRegistry;
    private final ParticipantTokenUtil participantTokenUtil;
    private final TranslationService translationService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    private static final String ATTR_MEETING_ID = "meetingId";
    private static final String ATTR_PARTICIPANT_ID = "participantId";
    private static final String ATTR_DISPLAY_NAME = "displayName";
    private static final String ATTR_SPOKEN_LANGUAGE = "spokenLanguage";

    private static final long MIN_MS_BETWEEN_TRANSLATE_REQUESTS = 1500;
    private final Map<String, Long> lastTranslateRequestTime = new ConcurrentHashMap<>();

    public SignalingWebSocketHandler(
            RoomRegistry roomRegistry,
            ParticipantTokenUtil participantTokenUtil,
            TranslationService translationService
    ) {
        this.roomRegistry = roomRegistry;
        this.participantTokenUtil = participantTokenUtil;
        this.translationService = translationService;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        Map<String, String> params = parseQueryParams(session.getUri());
        String meetingIdParam = params.get("meetingId");
        String token = params.get("token");

        if (meetingIdParam == null || token == null) {
            closeWithReason(session, "Missing meetingId or token");
            return;
        }

        UUID meetingId;
        try {
            meetingId = UUID.fromString(meetingIdParam);
        } catch (IllegalArgumentException e) {
            closeWithReason(session, "Invalid meetingId format");
            return;
        }

        if (!participantTokenUtil.isTokenValid(token, meetingId)) {
            closeWithReason(session, "Invalid or expired participant token");
            return;
        }

        String displayName = participantTokenUtil.extractDisplayName(token);
        String spokenLanguage = participantTokenUtil.extractSpokenLanguage(token);
        String participantId = UUID.randomUUID().toString();

        session.getAttributes().put(ATTR_MEETING_ID, meetingId);
        session.getAttributes().put(ATTR_PARTICIPANT_ID, participantId);
        session.getAttributes().put(ATTR_DISPLAY_NAME, displayName);
        session.getAttributes().put(ATTR_SPOKEN_LANGUAGE, spokenLanguage);

        ParticipantConnection newConnection = new ParticipantConnection(participantId, displayName, session);

        List<Map<String, String>> existingPeers = roomRegistry.getParticipants(meetingId).stream()
                .map(p -> {
                    String peerLang = (String) p.getSession().getAttributes().get(ATTR_SPOKEN_LANGUAGE);
                    return Map.of(
                            "participantId", p.getParticipantId(),
                            "displayName", p.getDisplayName(),
                            "spokenLanguage", peerLang != null ? peerLang : "unknown"
                    );
                })
                .collect(Collectors.toList());

        roomRegistry.addParticipant(meetingId, newConnection);

        ObjectNode existingPeersMsg = objectMapper.createObjectNode();
        existingPeersMsg.put("type", "existing-peers");
        existingPeersMsg.set("peers", objectMapper.valueToTree(existingPeers));
        existingPeersMsg.put("yourParticipantId", participantId);
        send(session, existingPeersMsg);

        ObjectNode peerJoinedMsg = objectMapper.createObjectNode();
        peerJoinedMsg.put("type", "peer-joined");
        peerJoinedMsg.put("participantId", participantId);
        peerJoinedMsg.put("displayName", displayName);
        peerJoinedMsg.put("spokenLanguage", spokenLanguage != null ? spokenLanguage : "unknown");
        broadcastToOthers(meetingId, participantId, peerJoinedMsg);
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
        JsonNode incoming = objectMapper.readTree(message.getPayload());
        String type = incoming.path("type").asText(null);

        if (type == null) return;

        UUID meetingId = (UUID) session.getAttributes().get(ATTR_MEETING_ID);
        String senderId = (String) session.getAttributes().get(ATTR_PARTICIPANT_ID);
        if (meetingId == null || senderId == null) return;

        switch (type) {
            case "offer":
            case "answer":
            case "ice-candidate":
                relayToTarget(meetingId, senderId, incoming);
                break;

            case "translate-request":
                handleTranslateRequest(session, senderId, incoming);
                break;

            case "leave-room":
                session.close(CloseStatus.NORMAL);
                break;

            default:
                break;
        }
    }

    // Expected payload now includes "sourceParticipantId" — WHOSE audio
    // this chunk came from (a remote peer's stream, captured on the
    // listener's own browser). We just echo it back unchanged in the
    // response so the frontend knows which video tile to attach the
    // translated audio to.
    private void handleTranslateRequest(WebSocketSession session, String participantId, JsonNode incoming) {
        long now = System.currentTimeMillis();
        Long lastRequest = lastTranslateRequestTime.get(participantId);
        if (lastRequest != null && (now - lastRequest) < MIN_MS_BETWEEN_TRANSLATE_REQUESTS) {
            sendTranslateError(session, null, "Too many requests — please wait a moment.");
            return;
        }
        lastTranslateRequestTime.put(participantId, now);

        JsonNode payload = incoming.path("payload");
        String audioBase64 = payload.path("audioBase64").asText(null);
        String sourceLanguageCode = payload.path("sourceLanguageCode").asText(null);
        String targetLanguageCode = payload.path("targetLanguageCode").asText(null);
        String sourceParticipantId = payload.path("sourceParticipantId").asText(null);

        if (audioBase64 == null || sourceLanguageCode == null || targetLanguageCode == null) {
            sendTranslateError(session, sourceParticipantId, "Missing required fields in translate-request");
            return;
        }

        try {
            byte[] audioBytes = Base64.getDecoder().decode(audioBase64);
            TranslationResult result = translationService.translateAudioChunk(
                    audioBytes, sourceLanguageCode, targetLanguageCode);

            ObjectNode response = objectMapper.createObjectNode();
            response.put("type", "translate-response");
            response.put("sourceParticipantId", sourceParticipantId);
            response.put("originalText", result.getOriginalText());
            response.put("translatedText", result.getTranslatedText());
            response.put("translatedAudioBase64", result.getTranslatedAudioBase64());
            send(session, response);

        } catch (Exception e) {
            System.out.println("[SignalingWebSocketHandler] Translation request failed:");
            e.printStackTrace();
            sendTranslateError(session, sourceParticipantId, "Translation failed: " + e.getMessage());
        }
    }

    private void sendTranslateError(WebSocketSession session, String sourceParticipantId, String message) {
        ObjectNode error = objectMapper.createObjectNode();
        error.put("type", "translate-error");
        if (sourceParticipantId != null) error.put("sourceParticipantId", sourceParticipantId);
        error.put("message", message);
        send(session, error);
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        Object meetingIdAttr = session.getAttributes().get(ATTR_MEETING_ID);
        Object participantIdAttr = session.getAttributes().get(ATTR_PARTICIPANT_ID);

        if (meetingIdAttr == null || participantIdAttr == null) return;

        UUID meetingId = (UUID) meetingIdAttr;
        String participantId = (String) participantIdAttr;

        roomRegistry.removeParticipant(meetingId, participantId);
        lastTranslateRequestTime.remove(participantId);

        ObjectNode peerLeftMsg = objectMapper.createObjectNode();
        peerLeftMsg.put("type", "peer-left");
        peerLeftMsg.put("participantId", participantId);
        broadcastToOthers(meetingId, participantId, peerLeftMsg);
    }

    private void relayToTarget(UUID meetingId, String senderId, JsonNode incoming) {
        String targetId = incoming.path("target").asText(null);
        if (targetId == null) return;

        ParticipantConnection target = roomRegistry.getParticipant(meetingId, targetId);
        if (target == null || !target.getSession().isOpen()) return;

        ObjectNode relayMsg = objectMapper.createObjectNode();
        relayMsg.put("type", incoming.path("type").asText());
        relayMsg.put("from", senderId);
        relayMsg.set("payload", incoming.path("payload"));

        send(target.getSession(), relayMsg);
    }

    private void broadcastToOthers(UUID meetingId, String excludeParticipantId, ObjectNode message) {
        for (ParticipantConnection p : roomRegistry.getParticipants(meetingId)) {
            if (!p.getParticipantId().equals(excludeParticipantId) && p.getSession().isOpen()) {
                send(p.getSession(), message);
            }
        }
    }

    private void send(WebSocketSession session, ObjectNode message) {
        try {
            if (session.isOpen()) {
                session.sendMessage(new TextMessage(objectMapper.writeValueAsString(message)));
            }
        } catch (Exception e) {
            // avoid crashing the handler if one send fails
        }
    }

    private void closeWithReason(WebSocketSession session, String reason) throws Exception {
        session.close(new CloseStatus(4001, reason));
    }

    private Map<String, String> parseQueryParams(URI uri) {
        String query = uri.getQuery();
        if (query == null) return Map.of();

        return java.util.Arrays.stream(query.split("&"))
                .map(pair -> pair.split("=", 2))
                .filter(pair -> pair.length == 2)
                .collect(Collectors.toMap(
                        pair -> java.net.URLDecoder.decode(pair[0], java.nio.charset.StandardCharsets.UTF_8),
                        pair -> java.net.URLDecoder.decode(pair[1], java.nio.charset.StandardCharsets.UTF_8),
                        (a, b) -> b
                ));
    }
}
