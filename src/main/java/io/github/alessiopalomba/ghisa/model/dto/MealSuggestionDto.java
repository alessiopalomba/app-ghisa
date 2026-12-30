package io.github.alessiopalomba.ghisa.model.dto;

import java.util.List;
import java.util.UUID;

/** What was kept of an answer of Claude: supplements are ids of the user's own list. */
public record MealSuggestionDto(MealDishDto main, MealDishDto quick, List<UUID> supplements) {}
