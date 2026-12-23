package io.github.alessiopalomba.hevyinsights.model.dto;

import java.time.LocalDate;

/** One week (Monday to Sunday) of training; weeks without workouts are included with zeros. */
public record WeekSummaryDto(LocalDate weekStart, int workouts, int sets, double volumeKg, long durationMinutes) {
}