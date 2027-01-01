package io.github.alessiopalomba.ghisa.model.dto.nutrition;

import java.time.LocalDate;
import java.util.List;
import org.jspecify.annotations.Nullable;

/** A day of the diary; {@code targets} is null when they cannot be computed. */
public record NutritionDayDto(
        LocalDate date,
        List<MealEntryDto> entries,
        MacrosDto totals,
        @Nullable NutritionTargetsDto targets) {}
