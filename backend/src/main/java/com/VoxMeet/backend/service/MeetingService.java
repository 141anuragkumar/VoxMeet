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

    @Value("${app.frontend-base-url:http://localhost:3000}")
    private String frontendBaseUrl;

    public MeetingService(MeetingRepository meetingRepository,
                           UserRepository userRepository,
                           ParticipantTokenUtil participantTokenUtil) {
        this.meetingRepository = meetingRepository;
        this.userRepository = userRepository;
        this.participantTokenUtil = participantTokenUtil;
    }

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

    public MeetingResponse getMeeting(UUID meetingId) {
        Meeting meeting = meetingRepository.findById(meetingId)
                .orElseThrow(() -> new IllegalArgumentException("Meeting not found"));
        return toResponse(meeting);
    }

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

    // UPDATED for live-translate: spokenLanguageCode from the request is
    // now baked into the participant token, so every other participant
    // automatically knows what language to translate FROM for this person
    // — no need to ask again mid-call.
    public GuestJoinResponse guestJoin(UUID meetingId, GuestJoinRequest request) {
        Meeting meeting = meetingRepository.findById(meetingId)
                .orElseThrow(() -> new IllegalArgumentException("Meeting not found"));

        if (meeting.getStatus() != Meeting.Status.ACTIVE) {
            throw new IllegalStateException("This meeting has ended");
        }

        String token = participantTokenUtil.generateParticipantToken(
                meetingId, request.getDisplayName(), request.getSpokenLanguageCode());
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
