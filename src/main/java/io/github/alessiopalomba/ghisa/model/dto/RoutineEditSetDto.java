package io.github.alessiopalomba.ghisa.model.dto;

/**
 * One planned set of a routine, as the editor shows and sends it. A set has a weight and repetitions, or a
 * duration or distance; the rest stays {@code null}. {@code repRangeStart}/{@code repRangeEnd} are the target
 * range ("8-10") when {@code reps} is empty.
 */
public record RoutineEditSetDto(
        String type,
        Double weightKg,
        Integer reps,
        Integer repRangeStart,
        Integer repRangeEnd,
        Integer distanceMeters,
        Integer durationSeconds,
        Double customMetric) {}
