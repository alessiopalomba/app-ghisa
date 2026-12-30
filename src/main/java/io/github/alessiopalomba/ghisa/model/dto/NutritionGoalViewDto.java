package io.github.alessiopalomba.ghisa.model.dto;

import java.util.List;

/** The saved choice (null if none), the targets (null if they cannot be computed), the data they lack
 * and, in Italian, why a computed value differs from what the goal asks. */
public record NutritionGoalViewDto(
        NutritionGoalDto goal, NutritionTargetsDto targets, List<String> missing, List<String> notes) {}
