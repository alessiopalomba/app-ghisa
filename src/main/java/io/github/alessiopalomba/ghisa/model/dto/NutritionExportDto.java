package io.github.alessiopalomba.ghisa.model.dto;

import java.util.List;

/** All the nutrition data of one user. */
public record NutritionExportDto(
        NutritionGoalDto goal, List<FoodDto> foods, List<MealEntryDto> entries, List<SavedMealDto> savedMeals) {}
