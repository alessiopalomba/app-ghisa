package io.github.alessiopalomba.ghisa.model.dto;

import java.time.LocalDate;
import java.time.LocalTime;

/** The dish eaten, with the values the user may have corrected. */
public record MealEatenDto(
        LocalDate date,
        LocalTime time,
        String name,
        Double grams,
        Double kcal,
        Double protein,
        Double carbs,
        Double fat) {}
