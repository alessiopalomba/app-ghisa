package io.github.alessiopalomba.ghisa.model.account;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** The personal access key of one user, as a SHA-256 (table {@code health_token}, ADR 0041). */
@Entity
@Table(name = "health_token")
public class HealthToken {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "token_hash", nullable = false)
    private String tokenHash;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    /** For JPA only. */
    protected HealthToken() {}

    public HealthToken(UUID userId) {
        this.userId = userId;
    }

    public void replace(String hash, Instant when) {
        this.tokenHash = hash;
        this.createdAt = when;
    }

    public UUID userId() {
        return userId;
    }

    public String tokenHash() {
        return tokenHash;
    }

    public Instant createdAt() {
        return createdAt;
    }
}
