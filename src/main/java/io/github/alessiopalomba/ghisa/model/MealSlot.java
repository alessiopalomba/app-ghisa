package io.github.alessiopalomba.ghisa.model;

import java.time.LocalDate;
import java.time.LocalTime;

/** One meal of one day. */
public record MealSlot(String name, LocalDate date, LocalTime time) {}
