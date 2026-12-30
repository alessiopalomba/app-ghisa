package io.github.alessiopalomba.ghisa.model.dto;

import io.github.alessiopalomba.ghisa.model.GoalType;

/** What the user chose; manual values and weight are optional. */
public record NutritionGoalDto(
        GoalType goal,
        Double activityFactor,
        Integer manualKcal,
        Integer manualProtein,
        Integer manualFat,
        Integer manualCarbs,
        Double weightKg) {}
