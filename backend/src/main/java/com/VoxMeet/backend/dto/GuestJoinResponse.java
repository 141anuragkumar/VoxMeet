package com.VoxMeet.backend.dto;

import java.util.UUID;

// The participantToken is what the frontend will later hand to the
// WebSocket signaling server (Phase 1 Step 3) to prove "I'm allowed to
// be in this specific meeting room". It is NOT the same as the login
// JWT from the Auth module — it's short-lived and scoped to one meeting.
public class GuestJoinResponse {

    private UUID meetingId;
    private String displayName;
    private String participantToken;

    public GuestJoinResponse() {
    }

    public GuestJoinResponse(UUID meetingId, String displayName, String participantToken) {
        this.meetingId = meetingId;
        this.displayName = displayName;
        this.participantToken = participantToken;
    }

    public UUID getMeetingId() {
        return meetingId;
    }

    public void setMeetingId(UUID meetingId) {
        this.meetingId = meetingId;
    }

    public String getDisplayName() {
        return displayName;
    }

    public void setDisplayName(String displayName) {
        this.displayName = displayName;
    }

    public String getParticipantToken() {
        return participantToken;
    }

    public void setParticipantToken(String participantToken) {
        this.participantToken = participantToken;
    }
}
