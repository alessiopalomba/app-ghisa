package io.github.alessiopalomba.ghisa.model.dto.nutrition;

import io.github.alessiopalomba.ghisa.model.nutrition.MealType;
import java.time.LocalDate;
import java.util.UUID;

/** Where to log a saved meal; the same {@code requestId} sent twice adds nothing. */
public record SavedMealLogDto(UUID requestId, LocalDate date, MealType meal) {}
