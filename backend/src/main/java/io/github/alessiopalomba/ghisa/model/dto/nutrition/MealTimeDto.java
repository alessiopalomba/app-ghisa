package io.github.alessiopalomba.ghisa.model.dto.nutrition;

import java.time.LocalTime;

/** A meal of the day and when it is eaten. */
public record MealTimeDto(String name, LocalTime time) {}
