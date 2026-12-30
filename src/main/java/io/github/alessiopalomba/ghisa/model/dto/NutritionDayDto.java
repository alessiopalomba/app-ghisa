package io.github.alessiopalomba.ghisa.model.dto;

import java.time.LocalDate;
import java.util.List;

/** A day of the diary; {@code targets} is null when they cannot be computed. */
public record NutritionDayDto(
        LocalDate date, List<MealEntryDto> entries, MacrosDto totals, NutritionTargetsDto targets) {}
