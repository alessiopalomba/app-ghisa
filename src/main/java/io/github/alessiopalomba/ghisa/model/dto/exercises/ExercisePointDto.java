package io.github.alessiopalomba.ghisa.model.dto.exercises;

import java.time.LocalDate;
import org.jspecify.annotations.Nullable;

/** An exercise in one workout: the best values of that session. */
public record ExercisePointDto(
        LocalDate date,
        String workoutId,
        double maxWeightKg,
        @Nullable Double oneRepMaxKg,
        double volumeKg,
        int sets) {}
