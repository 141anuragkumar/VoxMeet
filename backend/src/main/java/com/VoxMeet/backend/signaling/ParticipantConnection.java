package com.VoxMeet.backend.signaling;

import org.springframework.web.socket.WebSocketSession;

// A simple holder for one connected participant inside a meeting room.
// participantId is generated fresh on EVERY connection (not the same as
// the User id) — this lets the same person open two tabs and be treated
// as two distinct peers, which is exactly what WebRTC mesh needs.
public class ParticipantConnection {

    private final String participantId;
    private final String displayName;
    private final WebSocketSession session;

    public ParticipantConnection(String participantId, String displayName, WebSocketSession session) {
        this.participantId = participantId;
        this.displayName = displayName;
        this.session = session;
    }

    public String getParticipantId() {
        return participantId;
    }

    public String getDisplayName() {
        return displayName;
    }

    public WebSocketSession getSession() {
        return session;
    }
}
