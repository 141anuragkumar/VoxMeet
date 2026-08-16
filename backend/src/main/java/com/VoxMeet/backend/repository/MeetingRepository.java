package com.VoxMeet.backend.repository;

import com.VoxMeet.backend.entity.Meeting;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface MeetingRepository extends JpaRepository<Meeting, UUID> {
    // findById(UUID) is already provided by JpaRepository — that's all
    // we need for now (lookup by the meeting's own id).
}
