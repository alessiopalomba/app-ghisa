package io.github.alessiopalomba.ghisa.model.dto.nutrition;

import io.github.alessiopalomba.ghisa.model.nutrition.MealType;
import java.time.LocalDate;
import java.util.UUID;

/** A line of the diary. The id in a PUT body is ignored. */
public record MealEntryDto(
        UUID id,
        LocalDate date,
        MealType meal,
        String name,
        Double grams,
        Double kcal,
        Double protein,
        Double carbs,
        Double fat) {}
