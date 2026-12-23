package io.github.alessiopalomba.hevyinsights.model.dto;

import java.time.Instant;

/** A workout in a list. {@code volumeKg} counts working sets (weight x reps). */
public record WorkoutSummaryDto(String id, String title, String routineId, Instant startTime, Instant endTime,
        long durationMinutes, int exercises, int sets, double volumeKg) {
}