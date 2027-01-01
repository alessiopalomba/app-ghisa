package io.github.alessiopalomba.ghisa.model.dto.nutrition;

import io.github.alessiopalomba.ghisa.model.nutrition.GoalType;
import org.jspecify.annotations.Nullable;

/** What the user chose; manual values and weight are optional. */
public record NutritionGoalDto(
        GoalType goal,
        Double activityFactor,
        @Nullable Integer manualKcal,
        @Nullable Integer manualProtein,
        @Nullable Integer manualFat,
        @Nullable Integer manualCarbs,
        @Nullable Double weightKg) {}
