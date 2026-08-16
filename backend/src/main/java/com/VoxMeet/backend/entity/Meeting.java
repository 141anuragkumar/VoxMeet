package com.VoxMeet.backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.UUID;

// One row = one meeting "room". The id is the same UUID used in the
// shareable join link (app.com/join/{id}), so it must be unguessable —
// UUID.randomUUID() (used by GenerationType.UUID) is fine for that.
@Entity
@Table(name = "meetings")
public class Meeting {

    public enum Status {
        ACTIVE, ENDED
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    // We store just the host's id (not a full @ManyToOne relationship) to
    // keep this module simple and decoupled from the User entity's internals.
    @Column(nullable = false)
    private UUID hostId;

    @Column(nullable = false)
    private String hostName;

    @Column(nullable = false)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Status status;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    private LocalDateTime endedAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        if (this.status == null) {
            this.status = Status.ACTIVE;
        }
    }

    public Meeting() {
    }

    public Meeting(UUID hostId, String hostName, String title) {
        this.hostId = hostId;
        this.hostName = hostName;
        this.title = title;
        this.status = Status.ACTIVE;
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public UUID getHostId() {
        return hostId;
    }

    public void setHostId(UUID hostId) {
        this.hostId = hostId;
    }

    public String getHostName() {
        return hostName;
    }

    public void setHostName(String hostName) {
        this.hostName = hostName;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public Status getStatus() {
        return status;
    }

    public void setStatus(Status status) {
        this.status = status;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getEndedAt() {
        return endedAt;
    }

    public void setEndedAt(LocalDateTime endedAt) {
        this.endedAt = endedAt;
    }
}
