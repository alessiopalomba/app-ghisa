package io.github.alessiopalomba.ghisa.model.dto;

/** What the user can and will eat. Allergies and foods to avoid are free text, comma separated. */
public record MealPrefsDto(String allergies, String avoid, Integer cookingMinutes, Boolean onRequestOnly) {}
