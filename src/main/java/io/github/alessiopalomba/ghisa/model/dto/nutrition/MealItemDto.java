package io.github.alessiopalomba.ghisa.model.dto.nutrition;

/** A portion: values of the {@code grams} eaten, not per 100 g. */
public record MealItemDto(String name, Double grams, Double kcal, Double protein, Double carbs, Double fat) {}
