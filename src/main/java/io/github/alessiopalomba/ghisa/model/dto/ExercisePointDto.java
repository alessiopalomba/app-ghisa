package io.github.alessiopalomba.ghisa.model.dto;

import java.time.LocalDate;

/** An exercise in one workout: the best values of that session. */
public record ExercisePointDto(
        LocalDate date, String workoutId, double maxWeightKg, Double oneRepMaxKg, double volumeKg, int sets) {}
