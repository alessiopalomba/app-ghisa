package io.github.alessiopalomba.ghisa.model.dto;

import org.jspecify.annotations.Nullable;

/** {@code null} until the user has answered once. */
public record MealPrefsViewDto(@Nullable MealPrefsDto preferences) {}
