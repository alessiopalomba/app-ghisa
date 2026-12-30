package io.github.alessiopalomba.ghisa.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** A routine of a finished phase, kept in full (table {@code routine_archive}, ADR 0020). */
@Entity
@Table(name = "routine_archive")
public class RoutineArchive {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "routine_id", nullable = false)
    private String routineId;

    @Column(nullable = false)
    private String title;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false)
    private String payload;

    @Column(name = "folder_title")
    private String folderTitle;

    @Column(name = "plan_phase_id")
    private UUID planPhaseId;

    @Column(name = "archived_at", nullable = false)
    private Instant archivedAt;

    @Column(name = "moved_on_hevy_at")
    private Instant movedOnHevyAt;

    @Column(name = "hidden_at")
    private Instant hiddenAt;

    protected RoutineArchive() {}

    public RoutineArchive(
            UUID id,
            UUID userId,
            String routineId,
            String title,
            String payload,
            UUID planPhaseId,
            String folderTitle,
            Instant archivedAt) {
        this.id = id;
        this.userId = userId;
        this.routineId = routineId;
        this.title = title;
        this.payload = payload;
        this.planPhaseId = planPhaseId;
        this.folderTitle = folderTitle;
        this.archivedAt = archivedAt;
    }

    public UUID id() {
        return id;
    }

    /** When the user hid the routine from Ghisa (null if not hidden): Hevy still has it where it was. */
    public Instant hiddenAt() {
        return hiddenAt;
    }

    public void hide(Instant when) {
        this.hiddenAt = when;
    }

    public UUID userId() {
        return userId;
    }

    public String routineId() {
        return routineId;
    }

    public String title() {
        return title;
    }

    public String payload() {
        return payload;
    }

    /** The Hevy folder the routine was in when it was archived (null if it was in none). */
    public String folderTitle() {
        return folderTitle;
    }

    public Instant archivedAt() {
        return archivedAt;
    }

    public Instant movedOnHevyAt() {
        return movedOnHevyAt;
    }

    /** Hevy has answered that the routine is now in the Archivio folder. */
    public void movedOnHevy(Instant when) {
        this.movedOnHevyAt = when;
    }
}
