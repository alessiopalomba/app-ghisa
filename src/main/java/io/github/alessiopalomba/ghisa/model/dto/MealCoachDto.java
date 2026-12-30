package io.github.alessiopalomba.ghisa.model.dto;

import io.github.alessiopalomba.ghisa.model.MealCoachState;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import org.jspecify.annotations.Nullable;

/** The box of the current meal. Everything but {@code state} is missing when there is no meal to speak of. */
public record MealCoachDto(
        MealCoachState state,
        @Nullable String meal,
        @Nullable LocalDate date,
        @Nullable LocalTime time,
        @Nullable MealDishDto main,
        @Nullable MealDishDto quick,
        List<SupplementDayItemDto> supplements,
        @Nullable MacrosDto left,
        boolean eaten,
        int othersLeft,
        @Nullable String message) {}
