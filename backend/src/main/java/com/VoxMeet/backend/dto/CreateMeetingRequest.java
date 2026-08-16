package com.VoxMeet.backend.dto;

// Title is optional — if the host doesn't provide one, the service
// will default it to something like "New Meeting".
public class CreateMeetingRequest {

    private String title;

    public CreateMeetingRequest() {
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }
}
