package com.VoxMeet.backend.controller;

import com.VoxMeet.backend.dto.*;
import com.VoxMeet.backend.service.MeetingService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/meetings")
public class MeetingController {

    private final MeetingService meetingService;

    public MeetingController(MeetingService meetingService) {
        this.meetingService = meetingService;
    }

    // PROTECTED — only a logged-in user can create a meeting (see SecurityConfig).
    // Authentication.getName() gives us the host's email, set by JwtAuthFilter.
    @PostMapping
    public ResponseEntity<MeetingResponse> createMeeting(
            @RequestBody(required = false) CreateMeetingRequest request,
            Authentication authentication
    ) {
        CreateMeetingRequest body = (request != null) ? request : new CreateMeetingRequest();
        MeetingResponse response = meetingService.createMeeting(authentication.getName(), body);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // PUBLIC — a guest needs to check meeting status BEFORE they've joined
    // or logged in, so this must not require a token.
    @GetMapping("/{meetingId}")
    public ResponseEntity<MeetingResponse> getMeeting(@PathVariable UUID meetingId) {
        return ResponseEntity.ok(meetingService.getMeeting(meetingId));
    }

    // PROTECTED — only the logged-in host can end a meeting.
    // MeetingService double-checks that the requester IS the host.
    @PutMapping("/{meetingId}/end")
    public ResponseEntity<MeetingResponse> endMeeting(
            @PathVariable UUID meetingId,
            Authentication authentication
    ) {
        MeetingResponse response = meetingService.endMeeting(meetingId, authentication.getName());
        return ResponseEntity.ok(response);
    }

    // PUBLIC — this is the whole point of the "no login required for guests"
    // flow. Returns a participant token for the signaling server (Phase 1 Step 3).
    @PostMapping("/{meetingId}/join")
    public ResponseEntity<GuestJoinResponse> guestJoin(
            @PathVariable UUID meetingId,
            @Valid @RequestBody GuestJoinRequest request
    ) {
        return ResponseEntity.ok(meetingService.guestJoin(meetingId, request));
    }

    // --- Error handling ---
    // Different exception types map to different, meaningful HTTP status codes
    // instead of one generic 500 for everything.

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleNotFound(IllegalArgumentException ex) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(errorBody(ex.getMessage()));
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<Map<String, String>> handleConflict(IllegalStateException ex) {
        return ResponseEntity.status(HttpStatus.GONE).body(errorBody(ex.getMessage()));
    }

    @ExceptionHandler(SecurityException.class)
    public ResponseEntity<Map<String, String>> handleForbidden(SecurityException ex) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(errorBody(ex.getMessage()));
    }

    private Map<String, String> errorBody(String message) {
        Map<String, String> body = new HashMap<>();
        body.put("error", message);
        return body;
    }
}
