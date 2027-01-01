package io.github.alessiopalomba.ghisa.model.profile;

import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryInputDto;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

/**
 * An injury the user tracks (table {@code injury}, ADR 0017). The rules about dates live here: a resolved injury
 * has a resolution day, and the day an estimate was set moves only when the estimate itself changes.
 */
@Entity
@Table(name = "injury")
public class Injury {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "body_area", nullable = false)
    private String bodyArea;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private InjuryKind kind;

    private String description;

    @Column(name = "current_condition")
    private String currentCondition;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private InjuryStatus status;

    /** Comma-separated muscle keys; see the migration. */
    @Column(name = "muscle_groups", nullable = false)
    private String muscleGroups;

    @Column(name = "started_on", nullable = false)
    private LocalDate startedOn;

    @Column(name = "estimated_recovery_days")
    private Integer estimatedRecoveryDays;

    @Enumerated(EnumType.STRING)
    @Column(name = "estimate_source")
    private EstimateSource estimateSource;

    @Column(name = "estimate_set_on")
    private LocalDate estimateSetOn;

    @Column(name = "resolved_on")
    private LocalDate resolvedOn;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** For JPA only. */
    protected Injury() {}

    public Injury(UUID id, UUID userId, InjuryInputDto input, LocalDate today, Instant now) {
        this.id = Objects.requireNonNull(id);
        this.userId = Objects.requireNonNull(userId);
        this.createdAt = now;
        apply(input, today, now);
    }

    /** Takes the values the user sent; {@code today} is the user's calendar day. */
    public void apply(InjuryInputDto input, LocalDate today, Instant now) {
        boolean estimateChanged = !Objects.equals(estimatedRecoveryDays, input.estimatedRecoveryDays())
                || estimateSource != input.estimateSource();
        this.bodyArea = input.bodyArea().strip();
        this.kind = input.kind();
        this.description = blankToNull(input.description());
        this.currentCondition = blankToNull(input.currentCondition());
        this.status = input.status();
        this.muscleGroups = String.join(",", input.muscleGroups());
        this.startedOn = input.startedOn();
        this.estimatedRecoveryDays = input.estimatedRecoveryDays();
        this.estimateSource = input.estimatedRecoveryDays() == null ? null : input.estimateSource();
        if (estimatedRecoveryDays == null) {
            this.estimateSetOn = null;
        } else if (estimateChanged || estimateSetOn == null) {
            this.estimateSetOn = today;
        }
        if (status == InjuryStatus.RESOLVED) {
            this.resolvedOn = resolvedOn == null ? today : resolvedOn;
        } else {
            this.resolvedOn = null;
        }
        this.updatedAt = now;
    }

    private static String blankToNull(String text) {
        return text == null || text.isBlank() ? null : text.strip();
    }

    public UUID id() {
        return id;
    }

    public String bodyArea() {
        return bodyArea;
    }

    public InjuryKind kind() {
        return kind;
    }

    public String description() {
        return description;
    }

    public String currentCondition() {
        return currentCondition;
    }

    public InjuryStatus status() {
        return status;
    }

    public List<String> muscleGroups() {
        return muscleGroups.isEmpty() ? List.of() : Arrays.asList(muscleGroups.split(","));
    }

    public LocalDate startedOn() {
        return startedOn;
    }

    public Integer estimatedRecoveryDays() {
        return estimatedRecoveryDays;
    }

    public EstimateSource estimateSource() {
        return estimateSource;
    }

    public LocalDate estimateSetOn() {
        return estimateSetOn;
    }

    public LocalDate resolvedOn() {
        return resolvedOn;
    }
}
