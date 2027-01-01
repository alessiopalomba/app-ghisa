package io.github.alessiopalomba.ghisa.service.nutrition;

import static io.github.alessiopalomba.ghisa.service.history.WorkoutValidator.isText;
import static io.github.alessiopalomba.ghisa.service.history.WorkoutValidator.isWithin;
import static io.github.alessiopalomba.ghisa.service.history.WorkoutValidator.require;

import io.github.alessiopalomba.ghisa.model.dto.nutrition.FoodDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.MealEntryDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.MealItemDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionGoalDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.SavedMealDto;
import java.time.LocalDate;
import java.util.Objects;

/** What the client may send about food (ADR 0030). The messages carry no value the user sent. */
public final class NutritionValidator {

    static final int MAX_ITEMS = 50;
    private static final LocalDate EARLIEST = LocalDate.of(2000, 1, 1);

    private NutritionValidator() {}

    public static void validate(NutritionGoalDto goal) {
        require(goal.goal() != null, "Obiettivo: CUT, MAINTAIN o BULK");
        require(
                goal.activityFactor() != null && isWithin(goal.activityFactor(), 1.2, 2.4),
                "Fattore di attività: da 1,2 a 2,4");
        require(isWithin(goal.manualKcal(), NutritionTargets.MIN_KCAL, 10_000), "Calorie manuali: da 1200 a 10000");
        require(
                isWithin(goal.manualProtein(), 0, 1000)
                        && isWithin(goal.manualFat(), 0, 1000)
                        && isWithin(goal.manualCarbs(), 0, 1000),
                "Proteine, grassi e carboidrati manuali: da 0 a 1000 g");
        require(isWithin(goal.weightKg(), 30, 300), "Peso: da 30 a 300 kg");
    }

    static void validate(FoodDto food) {
        name(food.name());
        require(present(food.kcal(), 0, 900), "Calorie per 100 g: da 0 a 900");
        require(
                present(food.protein(), 0, 100) && present(food.carbs(), 0, 100) && present(food.fat(), 0, 100),
                "Proteine, carboidrati e grassi per 100 g: da 0 a 100");
    }

    static void validate(MealEntryDto entry, LocalDate today) {
        date(entry.date(), today);
        require(entry.meal() != null, "Pasto: BREAKFAST, LUNCH, DINNER o SNACK");
        portion(new MealItemDto(
                entry.name(), entry.grams(), entry.kcal(), entry.protein(), entry.carbs(), entry.fat()));
    }

    static void validate(SavedMealDto meal) {
        name(meal.name());
        require(
                meal.items() != null
                        && !meal.items().isEmpty()
                        && meal.items().size() <= MAX_ITEMS
                        && meal.items().stream().allMatch(Objects::nonNull),
                "Alimenti del pasto: da 1 a 50");
        meal.items().forEach(NutritionValidator::portion);
    }

    public static void date(LocalDate date, LocalDate today) {
        require(
                date != null && !date.isBefore(EARLIEST) && !date.isAfter(today.plusYears(1)),
                "Data: dal 2000-01-01 a un anno da oggi");
    }

    private static void portion(MealItemDto item) {
        name(item.name());
        require(item.grams() != null && item.grams() >= 0.1 && item.grams() <= 5000, "Grammi: da 0,1 a 5000");
        require(present(item.kcal(), 0, 10_000), "Calorie: da 0 a 10000");
        require(
                present(item.protein(), 0, 1000) && present(item.carbs(), 0, 1000) && present(item.fat(), 0, 1000),
                "Proteine, carboidrati e grassi: da 0 a 1000 g");
    }

    private static void name(String name) {
        require(isText(name), "Nome: da 1 a 200 caratteri");
    }

    private static boolean present(Double value, double min, double max) {
        return value != null && isWithin(value, min, max);
    }
}
