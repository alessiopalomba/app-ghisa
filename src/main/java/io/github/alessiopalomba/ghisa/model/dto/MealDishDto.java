package io.github.alessiopalomba.ghisa.model.dto;

import java.util.List;

/** A proposed dish; calories and macros are estimates. */
public record MealDishDto(
        String name,
        List<MealIngredientDto> ingredients,
        List<String> steps,
        double kcal,
        double protein,
        double carbs,
        double fat) {}
