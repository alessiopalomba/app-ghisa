package io.github.alessiopalomba.ghisa.model.dto.history;

import java.time.Instant;
import java.util.Objects;
import org.jspecify.annotations.Nullable;

/**
 * One set of a workout, flattened with the exercise it belongs to. Fields Hevy leaves empty are {@code null}
 * (a plank has a duration and no weight).
 *
 * @param type Hevy's set type: {@code normal} for working sets, {@code warmup}, {@code failure}, {@code dropset}
 * @param completedAt when the set was ticked off; only Ghisa workouts have it
 */
public record SetDto(
        int exerciseIndex,
        @Nullable String templateId,
        @Nullable String exerciseTitle,
        int setIndex,
        String type,
        @Nullable Double weightKg,
        @Nullable Integer reps,
        @Nullable Integer durationSeconds,
        @Nullable Double distanceMeters,
        @Nullable Double rpe,
        @Nullable Instant completedAt) {

    public SetDto {
        Objects.requireNonNull(type, "type");
    }
}
