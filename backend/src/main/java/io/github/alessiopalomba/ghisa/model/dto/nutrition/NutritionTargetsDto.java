package io.github.alessiopalomba.ghisa.model.dto.nutrition;

/** Daily targets: kcal and grams. */
public record NutritionTargetsDto(int kcal, int protein, int fat, int carbs) {}
