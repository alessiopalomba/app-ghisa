package io.github.alessiopalomba.ghisa.model.history;

import io.github.alessiopalomba.ghisa.model.dto.history.SetDto;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.time.Instant;

/** One set of a {@link Workout} (table {@code workout_set}). */
@Embeddable
public record WorkoutSet(
        @Column(name = "exercise_index") int exerciseIndex,
        @Column(name = "template_id") String templateId,
        @Column(name = "exercise_title") String exerciseTitle,
        @Column(name = "set_index") int setIndex,
        @Column(name = "type") String type,
        @Column(name = "weight_kg") Double weightKg,
        @Column(name = "reps") Integer reps,
        @Column(name = "duration_seconds") Integer durationSeconds,
        @Column(name = "distance_meters") Double distanceMeters,
        @Column(name = "rpe") Double rpe,
        @Column(name = "completed_at") Instant completedAt) {

    public static WorkoutSet of(SetDto set) {
        return new WorkoutSet(
                set.exerciseIndex(),
                set.templateId(),
                set.exerciseTitle(),
                set.setIndex(),
                set.type(),
                set.weightKg(),
                set.reps(),
                set.durationSeconds(),
                set.distanceMeters(),
                set.rpe(),
                set.completedAt());
    }

    public SetDto toDto() {
        return new SetDto(
                exerciseIndex,
                templateId,
                exerciseTitle,
                setIndex,
                type,
                weightKg,
                reps,
                durationSeconds,
                distanceMeters,
                rpe,
                completedAt);
    }
}
