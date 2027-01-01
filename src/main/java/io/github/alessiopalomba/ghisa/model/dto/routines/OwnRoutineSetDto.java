package io.github.alessiopalomba.ghisa.model.dto.routines;

import org.jspecify.annotations.Nullable;

/**
 * One planned set of an own routine; its place in the list is its order. With a rep range ("8-12") {@code reps} is its
 * lower end and {@code repsMax} its upper one.
 */
public record OwnRoutineSetDto(
        String type,
        @Nullable Double weightKg,
        @Nullable Integer reps,
        @Nullable Integer repsMax,
        @Nullable Integer durationSeconds,
        @Nullable Double distanceMeters) {}
