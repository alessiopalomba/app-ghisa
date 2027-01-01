package io.github.alessiopalomba.ghisa.model.plan;

import io.github.alessiopalomba.ghisa.model.dto.plan.PlanInputDto;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;

/** The plan the user follows (table {@code training_plan}, ADR 0020). Its phases are {@link PlanPhase}. */
@Entity
@Table(name = "training_plan")
public class TrainingPlan {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(nullable = false)
    private String name;

    private String goal;

    @Column(name = "days_per_week", nullable = false)
    private int daysPerWeek;

    @Column(name = "starts_on", nullable = false)
    private LocalDate startsOn;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private PlanStatus status;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** For JPA only. */
    protected TrainingPlan() {}

    public TrainingPlan(UUID id, UUID userId, PlanInputDto input, LocalDate startsOn, Instant now) {
        this.id = Objects.requireNonNull(id);
        this.userId = Objects.requireNonNull(userId);
        this.name = input.name().strip();
        this.goal = input.goal() == null || input.goal().isBlank()
                ? null
                : input.goal().strip();
        this.daysPerWeek = input.daysPerWeek();
        this.startsOn = startsOn;
        this.status = PlanStatus.ACTIVE;
        this.createdAt = now;
        this.updatedAt = now;
    }

    /** The user made a newer plan: this one stays as history. */
    public void end(Instant now) {
        this.status = PlanStatus.ENDED;
        this.updatedAt = now;
    }

    /** The weekly goal, changed on its own when the user confirms it (ADR 0035). */
    public void retarget(int days, Instant now) {
        this.daysPerWeek = days;
        this.updatedAt = now;
    }

    public UUID id() {
        return id;
    }

    public String name() {
        return name;
    }

    public String goal() {
        return goal;
    }

    public int daysPerWeek() {
        return daysPerWeek;
    }

    public LocalDate startsOn() {
        return startsOn;
    }

    public PlanStatus status() {
        return status;
    }
}
