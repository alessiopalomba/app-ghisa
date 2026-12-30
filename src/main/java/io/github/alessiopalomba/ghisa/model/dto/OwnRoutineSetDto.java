package io.github.alessiopalomba.ghisa.model.dto;

/** One planned set of an own routine; its place in the list is its order. */
public record OwnRoutineSetDto(
        String type, Double weightKg, Integer reps, Integer durationSeconds, Double distanceMeters) {}
