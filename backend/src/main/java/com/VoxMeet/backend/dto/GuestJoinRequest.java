package com.VoxMeet.backend.dto;

import jakarta.validation.constraints.NotBlank;

// Used by guests who are NOT logged in — they just provide a display name.
public class GuestJoinRequest {

    @NotBlank(message = "Display name is required")
    private String displayName;

    public GuestJoinRequest() {
    }

    public String getDisplayName() {
        return displayName;
    }

    public void setDisplayName(String displayName) {
        this.displayName = displayName;
    }
}
