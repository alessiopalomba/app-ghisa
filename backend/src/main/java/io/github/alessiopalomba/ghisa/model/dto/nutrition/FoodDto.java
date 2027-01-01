package io.github.alessiopalomba.ghisa.model.dto.nutrition;

import java.util.UUID;

/** A food of the user, values per 100 g. The id in a PUT body is ignored. */
public record FoodDto(UUID id, String name, Double kcal, Double protein, Double carbs, Double fat) {}
