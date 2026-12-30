package io.github.alessiopalomba.ghisa.model.dto;

import org.jspecify.annotations.Nullable;

/** One planned set of an own routine; its place in the list is its order. */
public record OwnRoutineSetDto(
        String type,
        @Nullable Double weightKg,
        @Nullable Integer reps,
        @Nullable Integer durationSeconds,
        @Nullable Double distanceMeters) {}
