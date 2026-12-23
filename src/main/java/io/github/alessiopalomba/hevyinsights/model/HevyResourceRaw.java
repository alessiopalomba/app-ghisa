package io.github.alessiopalomba.hevyinsights.model;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.Instant;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * One Hevy routine, body measurement or exercise template as stored by us: the original JSON (table
 * {@code hevy_resource_raw}, ADR 0015). Each sync gives the complete current set, so the stored row always
 * takes the newest version; a resource missing from Hevy is only marked ({@code deleted_at}) and comes back
 * if Hevy returns it again.
 */
@Entity
@Table(name = "hevy_resource_raw")
public class HevyResourceRaw {

    @EmbeddedId
    private HevyResourceRawId id;

    /** Original Hevy JSON, stored as {@code JSONB}. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "payload", nullable = false)
    private String payload;

    /** Only routines have it; {@code null} for the other kinds. */
    @Column(name = "hevy_updated_at")
    private Instant hevyUpdatedAt;

    @Column(name = "synced_at", nullable = false)
    private Instant syncedAt;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    /** For JPA only. */
    protected HevyResourceRaw() {
    }

    public HevyResourceRaw(HevyResourceRawId id, String payload, Instant hevyUpdatedAt, Instant syncedAt) {
        this.id = id;
        this.payload = payload;
        this.hevyUpdatedAt = hevyUpdatedAt;
        this.syncedAt = syncedAt;
    }

    /** Takes the version Hevy has now, and undoes a previous deletion mark. */
    public void replaceWith(String newPayload, Instant newHevyUpdatedAt, Instant now) {
        this.payload = newPayload;
        this.hevyUpdatedAt = newHevyUpdatedAt;
        this.syncedAt = now;
        this.deletedAt = null;
    }

    /** Marks the resource as missing from Hevy; the first deletion time is kept. */
    public void markDeleted(Instant at) {
        if (deletedAt == null) {
            deletedAt = at;
        }
    }

    public HevyResourceRawId id() {
        return id;
    }

    public String payload() {
        return payload;
    }

    public Instant hevyUpdatedAt() {
        return hevyUpdatedAt;
    }

    public Instant syncedAt() {
        return syncedAt;
    }

    public Instant deletedAt() {
        return deletedAt;
    }
}
