package io.github.alessiopalomba.ghisa.model.coach;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** A saved chat of a user (table {@code conversation}, ADR 0026). */
@Entity
@Table(name = "conversation")
public class Conversation {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(nullable = false)
    private String title;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Conversation() {}

    public Conversation(UUID id, UUID userId, String title, Instant now) {
        this.id = id;
        this.userId = userId;
        this.title = title;
        this.updatedAt = now;
    }

    public void touch(Instant now) {
        updatedAt = now;
    }

    public UUID id() {
        return id;
    }

    public String title() {
        return title;
    }

    public Instant updatedAt() {
        return updatedAt;
    }
}
