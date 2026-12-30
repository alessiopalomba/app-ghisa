package io.github.alessiopalomba.ghisa.model.dto;

import java.time.Instant;
import java.util.Objects;

/**
 * One set of a workout, flattened with the exercise it belongs to. Fields Hevy leaves empty are {@code null}
 * (a plank has a duration and no weight).
 *
 * @param type Hevy's set type: {@code normal} for working sets, {@code warmup}, {@code failure}, {@code dropset}
 * @param completedAt when the set was ticked off; only Ghisa workouts have it
 */
public record SetDto(
        int exerciseIndex,
        String templateId,
        String exerciseTitle,
        int setIndex,
        String type,
        Double weightKg,
        Integer reps,
        Integer durationSeconds,
        Double distanceMeters,
        Double rpe,
        Instant completedAt) {

    public SetDto {
        Objects.requireNonNull(type, "type");
    }
}
