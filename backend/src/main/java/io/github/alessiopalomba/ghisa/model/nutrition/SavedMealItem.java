package io.github.alessiopalomba.ghisa.model.nutrition;

import io.github.alessiopalomba.ghisa.model.dto.nutrition.MealItemDto;
import jakarta.persistence.Embeddable;

/** One portion of a {@link SavedMeal} (table {@code saved_meal_item}). */
@Embeddable
public record SavedMealItem(String name, double grams, double kcal, double protein, double carbs, double fat) {

    public static SavedMealItem of(MealItemDto item) {
        return new SavedMealItem(item.name(), item.grams(), item.kcal(), item.protein(), item.carbs(), item.fat());
    }

    public MealItemDto toDto() {
        return new MealItemDto(name, grams, kcal, protein, carbs, fat);
    }
}
