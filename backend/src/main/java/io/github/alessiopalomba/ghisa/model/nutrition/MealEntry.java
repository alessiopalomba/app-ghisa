package io.github.alessiopalomba.ghisa.model.nutrition;

import io.github.alessiopalomba.ghisa.model.UserItemId;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.MealEntryDto;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.time.LocalDate;

/** A line of the food diary (table {@code meal_entry}, ADR 0030), with its own copy of the values. */
@Entity
@Table(name = "meal_entry")
public class MealEntry {

    @EmbeddedId
    private UserItemId id;

    private LocalDate date;

    @Enumerated(EnumType.STRING)
    private MealType meal;

    private String name;
    private double grams;
    private double kcal;
    private double protein;
    private double carbs;
    private double fat;

    /** For JPA only. */
    protected MealEntry() {}

    public MealEntry(UserItemId id) {
        this.id = id;
    }

    public void apply(MealEntryDto input) {
        date = input.date();
        meal = input.meal();
        name = input.name();
        grams = input.grams();
        kcal = input.kcal();
        protein = input.protein();
        carbs = input.carbs();
        fat = input.fat();
    }

    public MealEntryDto toDto() {
        return new MealEntryDto(id.id(), date, meal, name, grams, kcal, protein, carbs, fat);
    }
}
