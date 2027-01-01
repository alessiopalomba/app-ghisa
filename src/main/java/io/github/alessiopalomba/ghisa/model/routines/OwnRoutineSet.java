package io.github.alessiopalomba.ghisa.model.routines;

import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineSetDto;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** One planned set of an {@link OwnRoutine} (table {@code own_routine_set}). */
@Embeddable
public record OwnRoutineSet(
        @Column(name = "exercise_index") int exerciseIndex,
        @Column(name = "set_index") int setIndex,
        @Column(name = "type") String type,
        @Column(name = "weight_kg") Double weightKg,
        @Column(name = "reps") Integer reps,
        @Column(name = "reps_max") Integer repsMax,
        @Column(name = "duration_seconds") Integer durationSeconds,
        @Column(name = "distance_meters") Double distanceMeters) {

    public OwnRoutineSetDto toDto() {
        return new OwnRoutineSetDto(type, weightKg, reps, repsMax, durationSeconds, distanceMeters);
    }
}
