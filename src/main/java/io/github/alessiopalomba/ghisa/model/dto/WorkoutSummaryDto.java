package io.github.alessiopalomba.ghisa.model.dto;

import io.github.alessiopalomba.ghisa.model.WorkoutSource;
import java.time.Instant;

/** A workout in a list. {@code volumeKg} counts working sets (weight x reps). */
public record WorkoutSummaryDto(
        String id,
        String title,
        String routineId,
        Instant startTime,
        Instant endTime,
        long durationMinutes,
        int exercises,
        int sets,
        double volumeKg,
        WorkoutSource source) {}
