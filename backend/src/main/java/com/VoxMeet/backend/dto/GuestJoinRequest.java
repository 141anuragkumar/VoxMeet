package com.VoxMeet.backend.dto;

import jakarta.validation.constraints.NotBlank;

// UPDATED for live-translate: guests now declare which language THEY will
// be speaking in, at join time. This gets embedded in their participant
// token and broadcast to everyone else in the room, so every listener's
// browser automatically knows "this incoming stream is in Hindi" without
// asking the speaker again mid-call.
public class GuestJoinRequest {

    @NotBlank(message = "Display name is required")
    private String displayName;

    @NotBlank(message = "Spoken language is required")
    private String spokenLanguageCode; // e.g. "hi-IN", "ta-IN", "en-IN"

    public GuestJoinRequest() {
    }

    public String getDisplayName() {
        return displayName;
    }

    public void setDisplayName(String displayName) {
        this.displayName = displayName;
    }

    public String getSpokenLanguageCode() {
        return spokenLanguageCode;
    }

    public void setSpokenLanguageCode(String spokenLanguageCode) {
        this.spokenLanguageCode = spokenLanguageCode;
    }
}
