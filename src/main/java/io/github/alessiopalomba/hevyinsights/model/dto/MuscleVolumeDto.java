package io.github.alessiopalomba.hevyinsights.model.dto;

import java.time.LocalDate;

/** Working sets and volume of the exercises whose primary muscle group is {@code muscleGroup}, in one week. */
public record MuscleVolumeDto(String muscleGroup, LocalDate weekStart, int sets, double volumeKg) {
}