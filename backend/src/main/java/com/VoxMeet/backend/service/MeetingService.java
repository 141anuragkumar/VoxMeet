package com.VoxMeet.backend.service;

import com.VoxMeet.backend.dto.*;
import com.VoxMeet.backend.entity.Meeting;
import com.VoxMeet.backend.entity.User;
import com.VoxMeet.backend.repository.MeetingRepository;
import com.VoxMeet.backend.repository.UserRepository;
import com.VoxMeet.backend.security.ParticipantTokenUtil;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public class MeetingService {

    private final MeetingRepository meetingRepository;
    private final UserRepository userRepository;
    private final ParticipantTokenUtil participantTokenUtil;

    // The frontend origin used to build the shareable join link.
    // Set this in application.properties; defaults to localhost:3000
    // (typical React dev server port) if not set.
    @Value("${app.frontend-base-url:http://localhost:3000}")
    private String frontendBaseUrl;

    public MeetingService(MeetingRepository meetingRepository,
                           UserRepository userRepository,
                           ParticipantTokenUtil participantTokenUtil) {
        this.meetingRepository = meetingRepository;
        this.userRepository = userRepository;
        this.participantTokenUtil = participantTokenUtil;
    }

    // hostEmail comes from the JWT (Authentication.getName()) in the controller —
    // we look up the actual User row to get their id and display name.
    public MeetingResponse createMeeting(String hostEmail, CreateMeetingRequest request) {
        User host = userRepository.findByEmail(hostEmail)
                .orElseThrow(() -> new IllegalArgumentException("Host user not found"));

        String title = (request.getTitle() == null || request.getTitle().isBlank())
                ? "New Meeting"
                : request.getTitle();

        Meeting meeting = new Meeting(host.getId(), host.getName(), title);
        meetingRepository.save(meeting);

        return toResponse(meeting);
    }

    // PUBLIC — guests need to check a meeting's status before joining,
    // without being logged in.
    public MeetingResponse getMeeting(UUID meetingId) {
        Meeting meeting = meetingRepository.findById(meetingId)
                .orElseThrow(() -> new IllegalArgumentException("Meeting not found"));
        return toResponse(meeting);
    }

    // Only the host can end their own meeting — enforced here, not just in the UI.
    public MeetingResponse endMeeting(UUID meetingId, String requesterEmail) {
        Meeting meeting = meetingRepository.findById(meetingId)
                .orElseThrow(() -> new IllegalArgumentException("Meeting not found"));

        User requester = userRepository.findByEmail(requesterEmail)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        if (!meeting.getHostId().equals(requester.getId())) {
            throw new SecurityException("Only the host can end this meeting");
        }

        meeting.setStatus(Meeting.Status.ENDED);
        meeting.setEndedAt(java.time.LocalDateTime.now());
        meetingRepository.save(meeting);

        return toResponse(meeting);
    }

    // Guests (logged in or not) call this to get a participant token for
    // the signaling server. We only check the meeting is ACTIVE — we don't
    // require the guest to have an account.
    public GuestJoinResponse guestJoin(UUID meetingId, GuestJoinRequest request) {
        Meeting meeting = meetingRepository.findById(meetingId)
                .orElseThrow(() -> new IllegalArgumentException("Meeting not found"));

        if (meeting.getStatus() != Meeting.Status.ACTIVE) {
            throw new IllegalStateException("This meeting has ended");
        }

        String token = participantTokenUtil.generateParticipantToken(meetingId, request.getDisplayName());
        return new GuestJoinResponse(meetingId, request.getDisplayName(), token);
    }

    private MeetingResponse toResponse(Meeting meeting) {
        String joinLink = frontendBaseUrl + "/join/" + meeting.getId();
        return new MeetingResponse(
                meeting.getId(),
                meeting.getTitle(),
                meeting.getHostName(),
                meeting.getStatus().name(),
                meeting.getStatus() == Meeting.Status.ACTIVE,
                joinLink,
                meeting.getCreatedAt()
        );
    }
}
