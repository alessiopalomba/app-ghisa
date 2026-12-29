package io.github.alessiopalomba.ghisa.model.dto;

import java.util.List;

/** The saved choice (null if none), the targets (null if they cannot be computed) and the data they lack. */
public record NutritionGoalViewDto(NutritionGoalDto goal, NutritionTargetsDto targets, List<String> missing) {
}
