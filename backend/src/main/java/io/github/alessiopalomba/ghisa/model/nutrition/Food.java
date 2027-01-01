package io.github.alessiopalomba.ghisa.model.nutrition;

import io.github.alessiopalomba.ghisa.model.UserItemId;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.FoodDto;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

/** A food of the user, values per 100 g (table {@code food}, ADR 0030). */
@Entity
@Table(name = "food")
public class Food {

    @EmbeddedId
    private UserItemId id;

    private String name;
    private double kcal;
    private double protein;
    private double carbs;
    private double fat;

    /** For JPA only. */
    protected Food() {}

    public Food(UserItemId id) {
        this.id = id;
    }

    public void apply(FoodDto input) {
        name = input.name();
        kcal = input.kcal();
        protein = input.protein();
        carbs = input.carbs();
        fat = input.fat();
    }

    public FoodDto toDto() {
        return new FoodDto(id.id(), name, kcal, protein, carbs, fat);
    }
}
