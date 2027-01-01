package io.github.alessiopalomba.ghisa.model.plan;

import io.github.alessiopalomba.ghisa.model.dto.plan.PhaseInputDto;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

/** One phase of a {@link TrainingPlan} (table {@code plan_phase}, ADR 0020). */
@Entity
@Table(name = "plan_phase")
public class PlanPhase {

    @Id
    private UUID id;

    @Column(name = "plan_id", nullable = false)
    private UUID planId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(nullable = false)
    private int position;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private PhaseKind kind;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private int weeks;

    private String notes;

    /** The day the user passed on from this phase (null: still the one followed, or not started). */
    @Column(name = "closed_on")
    private LocalDate closedOn;

    /** The weeks start with the first workout, not on the computed day (ADR 0039). */
    @Column(name = "from_first_workout", nullable = false)
    private boolean fromFirstWorkout;

    /** Comma-separated Hevy routine ids; see the migration. */
    @Column(name = "routine_ids", nullable = false)
    private String routineIds = "";

    /** For JPA only. */
    protected PlanPhase() {}

    public PlanPhase(UUID id, UUID planId, UUID userId, int position, PhaseInputDto input) {
        this.id = Objects.requireNonNull(id);
        this.planId = Objects.requireNonNull(planId);
        this.userId = Objects.requireNonNull(userId);
        this.position = position;
        this.kind = input.kind();
        this.name = input.name().strip();
        this.weeks = input.weeks();
        this.notes = input.notes() == null || input.notes().isBlank()
                ? null
                : input.notes().strip();
    }

    /** The user confirmed passing on: the phase ends that day and the next one starts the day after. */
    public void close(LocalDate day) {
        this.closedOn = day;
    }

    public void lengthen(int weeks) {
        this.weeks = weeks;
    }

    public void countFromFirstWorkout() {
        this.fromFirstWorkout = true;
    }

    public boolean fromFirstWorkout() {
        return fromFirstWorkout;
    }

    public LocalDate closedOn() {
        return closedOn;
    }

    /** Remembers a routine made for this phase; the same id twice is kept once. */
    public void addRoutine(String routineId) {
        List<String> ids = new ArrayList<>(routineIds());
        if (!ids.contains(routineId)) {
            ids.add(routineId);
            this.routineIds = String.join(",", ids);
        }
    }

    /** Each id with a replacement becomes it; the order stays and nothing is listed twice. */
    public void relink(Map<String, String> replacements) {
        this.routineIds = String.join(
                ",",
                routineIds().stream()
                        .map(id -> replacements.getOrDefault(id, id))
                        .distinct()
                        .toList());
    }

    public void removeRoutines(Collection<String> gone) {
        this.routineIds = String.join(
                ",", routineIds().stream().filter(id -> !gone.contains(id)).toList());
    }

    public UUID id() {
        return id;
    }

    public UUID planId() {
        return planId;
    }

    public int position() {
        return position;
    }

    public PhaseKind kind() {
        return kind;
    }

    public String name() {
        return name;
    }

    public int weeks() {
        return weeks;
    }

    public String notes() {
        return notes;
    }

    public List<String> routineIds() {
        return routineIds.isEmpty() ? List.of() : Arrays.asList(routineIds.split(","));
    }
}
