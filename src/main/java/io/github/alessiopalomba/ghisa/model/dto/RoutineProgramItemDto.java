package io.github.alessiopalomba.ghisa.model.dto;

/** One day of a program: the routine created on Hevy, or why it was not (then {@code routine} is null). */
public record RoutineProgramItemDto(RoutineEditDto routine, String error) {
}
