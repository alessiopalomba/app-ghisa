package io.github.alessiopalomba.ghisa.service.nutrition;

import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.UserItemId;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.FoodDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.SavedMealDto;
import io.github.alessiopalomba.ghisa.model.nutrition.Food;
import io.github.alessiopalomba.ghisa.model.nutrition.SavedMeal;
import io.github.alessiopalomba.ghisa.repository.nutrition.FoodRepository;
import io.github.alessiopalomba.ghisa.repository.nutrition.SavedMealRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import io.github.alessiopalomba.ghisa.service.account.RowQuota;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The current user's own foods and saved meals (ADR 0030). */
@Service
public class FoodService {

    private final RowQuota quota;
    private final FoodRepository foods;
    private final SavedMealRepository meals;
    private final CurrentUser currentUser;

    public FoodService(FoodRepository foods, SavedMealRepository meals, CurrentUser currentUser, RowQuota quota) {
        this.quota = quota;
        this.foods = foods;
        this.meals = meals;
        this.currentUser = currentUser;
    }

    @Transactional(readOnly = true)
    public List<FoodDto> foods() {
        return foods.findByIdUserIdOrderByNameAscIdIdAsc(currentUser.id()).stream()
                .map(Food::toDto)
                .toList();
    }

    @Transactional
    public FoodDto saveFood(UUID id, FoodDto content) {
        NutritionValidator.validate(content);
        UserItemId key = key(id);
        foods.lock("food/" + key.userId() + "/" + key.id());
        Food food = foods.findById(key).orElseGet(() -> {
            quota.requireRoomFor(RowQuota.Kind.FOODS);
            return new Food(key);
        });
        food.apply(content);
        return foods.save(food).toDto();
    }

    @Transactional
    public void deleteFood(UUID id) {
        foods.delete(foods.findById(key(id)).orElseThrow(() -> new ResourceNotFoundException("No food " + id)));
    }

    @Transactional(readOnly = true)
    public List<SavedMealDto> meals() {
        return meals.findByIdUserIdOrderByNameAscIdIdAsc(currentUser.id()).stream()
                .map(SavedMeal::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public SavedMealDto meal(UUID id) {
        return find(id).toDto();
    }

    @Transactional
    public SavedMealDto saveMeal(UUID id, SavedMealDto content) {
        NutritionValidator.validate(content);
        UserItemId key = key(id);
        meals.lock("saved-meal/" + key.userId() + "/" + key.id());
        SavedMeal meal = meals.findById(key).orElseGet(() -> {
            quota.requireRoomFor(RowQuota.Kind.SAVED_MEALS);
            return new SavedMeal(key);
        });
        meal.apply(content);
        return meals.save(meal).toDto();
    }

    @Transactional
    public void deleteMeal(UUID id) {
        meals.delete(find(id));
    }

    private SavedMeal find(UUID id) {
        return meals.findById(key(id)).orElseThrow(() -> new ResourceNotFoundException("No saved meal " + id));
    }

    private UserItemId key(UUID id) {
        return new UserItemId(currentUser.id(), id);
    }
}
