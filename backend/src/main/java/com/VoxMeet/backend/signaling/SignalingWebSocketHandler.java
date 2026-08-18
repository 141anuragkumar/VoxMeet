package com.VoxMeet.backend.signaling;

import com.VoxMeet.backend.security.ParticipantTokenUtil;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.net.URI;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

// This is the heart of Phase 1 Step 3. One instance of this class handles
// EVERY WebSocket connection for EVERY meeting room — rooms are separated
// logically using RoomRegistry, not by having separate handler instances.
//
// IMPORTANT DESIGN POINT for your viva: this class does NOT understand what
// SDP offers/answers or ICE candidates actually mean. It just reads a
// "target" field and forwards the message's "payload" to that target
// untouched. The browsers on both ends are the ones that understand WebRTC
// internals — the server is a dumb relay by design. This keeps the server
// simple and means we never have to update it if the WebRTC protocol
// details change.
@Component
public class SignalingWebSocketHandler extends TextWebSocketHandler {

    private final RoomRegistry roomRegistry;
    private final ParticipantTokenUtil participantTokenUtil;
    private final ObjectMapper objectMapper = new ObjectMapper();

    // Spring stores custom per-session data in session.getAttributes() —
    // we use it to remember which meetingId/participantId each session
    // belongs to, so afterConnectionClosed knows what to clean up.
    private static final String ATTR_MEETING_ID = "meetingId";
    private static final String ATTR_PARTICIPANT_ID = "participantId";
    private static final String ATTR_DISPLAY_NAME = "displayName";

    public SignalingWebSocketHandler(RoomRegistry roomRegistry, ParticipantTokenUtil participantTokenUtil) {
        this.roomRegistry = roomRegistry;
        this.participantTokenUtil = participantTokenUtil;
    }

    // Called once, right after the WebSocket handshake succeeds.
    // This is where we authenticate the connection using the
    // participantToken from Phase 1 Step 2's /join endpoint.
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

        // This is the security check for the ENTIRE signaling layer —
        // no valid participant token, no room access. Note this token
        // came from POST /api/meetings/{id}/join in Step 2, NOT from the
        // login JWT — even guests who never logged in can pass this check.
        if (!participantTokenUtil.isTokenValid(token, meetingId)) {
            closeWithReason(session, "Invalid or expired participant token");
            return;
        }

        String displayName = participantTokenUtil.extractDisplayName(token);
        String participantId = UUID.randomUUID().toString();

        session.getAttributes().put(ATTR_MEETING_ID, meetingId);
        session.getAttributes().put(ATTR_PARTICIPANT_ID, participantId);
        session.getAttributes().put(ATTR_DISPLAY_NAME, displayName);

        ParticipantConnection newConnection = new ParticipantConnection(participantId, displayName, session);

        // Grab the list of people ALREADY in the room before we add ourselves,
        // so we can tell the new participant who they need to connect to.
        List<Map<String, String>> existingPeers = roomRegistry.getParticipants(meetingId).stream()
                .map(p -> Map.of("participantId", p.getParticipantId(), "displayName", p.getDisplayName()))
                .collect(Collectors.toList());

        roomRegistry.addParticipant(meetingId, newConnection);

        // Tell the NEW participant who's already here (they'll create an
        // offer for each one, per the Phase 2 WebRTC prompt)
        ObjectNode existingPeersMsg = objectMapper.createObjectNode();
        existingPeersMsg.put("type", "existing-peers");
        existingPeersMsg.set("peers", objectMapper.valueToTree(existingPeers));
        existingPeersMsg.put("yourParticipantId", participantId);
        send(session, existingPeersMsg);

        // Tell EVERYONE ELSE a new peer has joined, so they know to expect
        // an offer from this participantId
        ObjectNode peerJoinedMsg = objectMapper.createObjectNode();
        peerJoinedMsg.put("type", "peer-joined");
        peerJoinedMsg.put("participantId", participantId);
        peerJoinedMsg.put("displayName", displayName);
        broadcastToOthers(meetingId, participantId, peerJoinedMsg);
    }

    // Called for every message sent by a connected client after the handshake.
    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
        JsonNode incoming = objectMapper.readTree(message.getPayload());
        String type = incoming.path("type").asText(null);

        if (type == null) return;

        UUID meetingId = (UUID) session.getAttributes().get(ATTR_MEETING_ID);
        String senderId = (String) session.getAttributes().get(ATTR_PARTICIPANT_ID);
        if (meetingId == null || senderId == null) return; // shouldn't happen if connect succeeded

        switch (type) {
            case "offer":
            case "answer":
            case "ice-candidate":
                // These three message types all follow the same shape:
                // { type, target, payload }. We just stamp "from" and relay
                // the payload untouched to the target participant.
                relayToTarget(meetingId, senderId, incoming);
                break;

            case "leave-room":
                // Optional explicit leave (in addition to the automatic
                // cleanup that happens in afterConnectionClosed below)
                session.close(CloseStatus.NORMAL);
                break;

            default:
                // Unknown message type — ignore rather than crash. Being
                // permissive here makes the frontend easier to iterate on.
                break;
        }
    }

    // Called automatically whenever a connection drops — whether the user
    // clicked "Leave", closed the tab, or their network just died. This is
    // what makes the "ghost participant" problem NOT happen.
    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        Object meetingIdAttr = session.getAttributes().get(ATTR_MEETING_ID);
        Object participantIdAttr = session.getAttributes().get(ATTR_PARTICIPANT_ID);

        if (meetingIdAttr == null || participantIdAttr == null) return;

        UUID meetingId = (UUID) meetingIdAttr;
        String participantId = (String) participantIdAttr;

        roomRegistry.removeParticipant(meetingId, participantId);

        ObjectNode peerLeftMsg = objectMapper.createObjectNode();
        peerLeftMsg.put("type", "peer-left");
        peerLeftMsg.put("participantId", participantId);
        broadcastToOthers(meetingId, participantId, peerLeftMsg);
    }

    // --- Helpers ---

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
            // In production you'd log this; for now we just avoid crashing
            // the whole handler if one send fails.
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
