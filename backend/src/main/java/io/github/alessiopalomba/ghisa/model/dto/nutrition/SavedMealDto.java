package io.github.alessiopalomba.ghisa.model.dto.nutrition;

import java.util.List;
import java.util.UUID;

/** A meal to log again. The id in a PUT body is ignored. */
public record SavedMealDto(UUID id, String name, List<MealItemDto> items) {}
