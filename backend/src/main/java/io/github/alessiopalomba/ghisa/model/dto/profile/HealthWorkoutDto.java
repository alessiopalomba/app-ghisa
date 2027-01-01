package io.github.alessiopalomba.ghisa.model.dto.profile;

/** A finished workout for the phone: ISO 8601 times with their offset, to the second. */
public record HealthWorkoutDto(String start, String end, String title) {}
