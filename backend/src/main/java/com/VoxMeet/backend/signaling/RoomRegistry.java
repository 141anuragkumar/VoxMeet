package com.VoxMeet.backend.signaling;

import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

// This is the "who is currently in which room" registry. It lives entirely
// in memory (RAM) — NOT in the database. That's a deliberate choice:
// a meeting room's live participant list is transient state, it doesn't
// need to survive a server restart, and keeping it in memory is far faster
// than round-tripping to Postgres for every join/leave.
//
// Limitation to mention in your report: since this is in-memory, it only
// works with a SINGLE backend server instance. If you ever scaled to
// multiple server instances, you'd need a shared store (e.g. Redis)
// instead. Fine for a final year project's scale.
@Component
public class RoomRegistry {

    // meetingId -> (participantId -> connection info)
    private final Map<UUID, Map<String, ParticipantConnection>> rooms = new ConcurrentHashMap<>();

    public void addParticipant(UUID meetingId, ParticipantConnection connection) {
        rooms
            .computeIfAbsent(meetingId, id -> new ConcurrentHashMap<>())
            .put(connection.getParticipantId(), connection);
    }

    public void removeParticipant(UUID meetingId, String participantId) {
        Map<String, ParticipantConnection> room = rooms.get(meetingId);
        if (room == null) return;

        room.remove(participantId);

        // Clean up empty rooms so the map doesn't grow forever
        if (room.isEmpty()) {
            rooms.remove(meetingId);
        }
    }

    public Collection<ParticipantConnection> getParticipants(UUID meetingId) {
        Map<String, ParticipantConnection> room = rooms.get(meetingId);
        return (room != null) ? room.values() : java.util.Collections.emptyList();
    }

    public ParticipantConnection getParticipant(UUID meetingId, String participantId) {
        Map<String, ParticipantConnection> room = rooms.get(meetingId);
        return (room != null) ? room.get(participantId) : null;
    }
}
