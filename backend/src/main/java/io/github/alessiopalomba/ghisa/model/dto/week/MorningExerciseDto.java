package io.github.alessiopalomba.ghisa.model.dto.week;

import org.jspecify.annotations.Nullable;

/** One exercise of the morning routine: {@code sets} of {@code reps} repetitions, or of {@code seconds}. */
public record MorningExerciseDto(
        String name,
        Integer sets,
        @Nullable Integer reps,
        @Nullable Integer seconds) {}
