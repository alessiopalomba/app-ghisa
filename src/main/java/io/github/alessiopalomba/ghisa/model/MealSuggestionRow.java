package io.github.alessiopalomba.ghisa.model;

import java.time.Instant;

/** A row of {@code meal_suggestion}. {@code payload} is the kept answer as JSON. */
public record MealSuggestionRow(boolean pending, String payload, String error, boolean eaten, Instant updatedAt) {}
