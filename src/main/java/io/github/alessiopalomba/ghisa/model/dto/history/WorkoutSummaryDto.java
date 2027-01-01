package io.github.alessiopalomba.ghisa.model.dto.history;

import io.github.alessiopalomba.ghisa.model.history.WorkoutSource;
import java.time.Instant;
import org.jspecify.annotations.Nullable;

/** A workout in a list. {@code volumeKg} counts working sets (weight x reps). */
public record WorkoutSummaryDto(
        String id,
        @Nullable String title,
        @Nullable String routineId,
        Instant startTime,
        @Nullable Instant endTime,
        long durationMinutes,
        int exercises,
        int sets,
        double volumeKg,
        WorkoutSource source) {}
