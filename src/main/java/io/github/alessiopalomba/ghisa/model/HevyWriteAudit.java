package io.github.alessiopalomba.ghisa.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * One change we sent to Hevy (table {@code hevy_write_audit}, ADR 0018): what Hevy had before and what we sent.
 * Saved before the request; {@link #complete} marks that Hevy accepted it.
 */
@Entity
@Table(name = "hevy_write_audit")
public class HevyWriteAudit {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "resource_kind", nullable = false)
    private String resourceKind;

    @Column(name = "resource_id", nullable = false)
    private String resourceId;

    @Column(name = "attempted_at", nullable = false)
    private Instant attemptedAt;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "previous_payload", nullable = false)
    private String previousPayload;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "sent_payload", nullable = false)
    private String sentPayload;

    @Column(name = "hevy_updated_before")
    private Instant hevyUpdatedBefore;

    @Column(name = "hevy_updated_after")
    private Instant hevyUpdatedAfter;

    @Column(name = "completed_at")
    private Instant completedAt;

    /** For JPA only. */
    protected HevyWriteAudit() {}

    public HevyWriteAudit(
            UUID userId,
            HevyResourceKind kind,
            String resourceId,
            Instant attemptedAt,
            String previousPayload,
            String sentPayload,
            Instant hevyUpdatedBefore) {
        this.id = UUID.randomUUID();
        this.userId = userId;
        this.resourceKind = kind.name();
        this.resourceId = resourceId;
        this.attemptedAt = attemptedAt;
        this.previousPayload = previousPayload;
        this.sentPayload = sentPayload;
        this.hevyUpdatedBefore = hevyUpdatedBefore;
    }

    public void complete(Instant at, Instant hevyUpdatedAfter) {
        this.completedAt = at;
        this.hevyUpdatedAfter = hevyUpdatedAfter;
    }

    public UUID id() {
        return id;
    }

    public String resourceId() {
        return resourceId;
    }

    public String previousPayload() {
        return previousPayload;
    }

    public String sentPayload() {
        return sentPayload;
    }

    public Instant hevyUpdatedBefore() {
        return hevyUpdatedBefore;
    }

    public Instant hevyUpdatedAfter() {
        return hevyUpdatedAfter;
    }

    public Instant completedAt() {
        return completedAt;
    }
}
