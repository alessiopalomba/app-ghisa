package io.github.alessiopalomba.ghisa.model.dto.routines;

import org.jspecify.annotations.Nullable;

/**
 * One planned set of a routine, as the editor shows and sends it. A set has a weight and repetitions, or a
 * duration or distance; the rest stays {@code null}. {@code repRangeStart}/{@code repRangeEnd} are the target
 * range ("8-10") when {@code reps} is empty.
 */
public record RoutineEditSetDto(
        String type,
        @Nullable Double weightKg,
        @Nullable Integer reps,
        @Nullable Integer repRangeStart,
        @Nullable Integer repRangeEnd,
        @Nullable Integer distanceMeters,
        @Nullable Integer durationSeconds,
        @Nullable Double customMetric) {}
