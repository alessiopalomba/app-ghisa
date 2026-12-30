package io.github.alessiopalomba.ghisa.model.dto;

/** {@code ask}: the user asked for it; {@code another}: a new proposal, or a retry after a failure. */
public record MealCoachRequestDto(boolean ask, boolean another) {}
