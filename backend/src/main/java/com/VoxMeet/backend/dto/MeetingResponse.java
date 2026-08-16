package com.VoxMeet.backend.dto;

import java.time.LocalDateTime;
import java.util.UUID;

// Shared response shape for "create meeting" and "get meeting info".
// joinLink is built by the service, not stored in the DB — it's just
// {frontendBaseUrl}/join/{meetingId}, computed on the fly.
public class MeetingResponse {

    private UUID meetingId;
    private String title;
    private String hostName;
    private String status;
    private boolean active;
    private String joinLink;
    private LocalDateTime createdAt;

    public MeetingResponse() {
    }

    public MeetingResponse(UUID meetingId, String title, String hostName, String status,
                            boolean active, String joinLink, LocalDateTime createdAt) {
        this.meetingId = meetingId;
        this.title = title;
        this.hostName = hostName;
        this.status = status;
        this.active = active;
        this.joinLink = joinLink;
        this.createdAt = createdAt;
    }

    public UUID getMeetingId() {
        return meetingId;
    }

    public void setMeetingId(UUID meetingId) {
        this.meetingId = meetingId;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getHostName() {
        return hostName;
    }

    public void setHostName(String hostName) {
        this.hostName = hostName;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }

    public String getJoinLink() {
        return joinLink;
    }

    public void setJoinLink(String joinLink) {
        this.joinLink = joinLink;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
}
