package io.github.alessiopalomba.ghisa.model.dto.nutrition;

/** What the coach reads: the goal and the daily average of the days logged in the last week. */
public record NutritionSummaryDto(NutritionGoalViewDto goal, int daysLogged, MacrosDto average) {}
