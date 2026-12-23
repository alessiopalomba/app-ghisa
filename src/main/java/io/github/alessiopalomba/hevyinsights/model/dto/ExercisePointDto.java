package io.github.alessiopalomba.hevyinsights.model.dto;

import java.time.LocalDate;

/** An exercise in one workout: the best values of that session. */
public record ExercisePointDto(LocalDate date, String workoutId, double maxWeightKg, double oneRepMaxKg,
        double volumeKg, int sets) {
}