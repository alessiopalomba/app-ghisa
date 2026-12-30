package io.github.alessiopalomba.ghisa.model.dto;

import org.jspecify.annotations.Nullable;

/** One day of a program: the routine created on Hevy, or why it was not (then {@code routine} is null). */
public record RoutineProgramItemDto(
        @Nullable RoutineEditDto routine, @Nullable String error) {}
