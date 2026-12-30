package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.model.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.dto.FoodDto;
import io.github.alessiopalomba.ghisa.model.dto.NutritionDayDto;
import io.github.alessiopalomba.ghisa.model.dto.SavedMealDto;
import io.github.alessiopalomba.ghisa.model.dto.SavedMealLogDto;
import io.github.alessiopalomba.ghisa.service.FoodDiaryService;
import io.github.alessiopalomba.ghisa.service.FoodService;
import io.github.alessiopalomba.ghisa.service.NutritionGoalService;
import io.github.alessiopalomba.ghisa.service.StoredDataService;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The user's own foods and saved meals (ADR 0030). */
@RestController
@RequestMapping("/api/nutrition")
public class FoodController {

    private final FoodService foods;
    private final FoodDiaryService diary;
    private final NutritionGoalService goals;
    private final StoredDataService storedData;
    private final HevyStoredDataReader reader;

    public FoodController(
            FoodService foods,
            FoodDiaryService diary,
            NutritionGoalService goals,
            StoredDataService storedData,
            HevyStoredDataReader reader) {
        this.foods = foods;
        this.diary = diary;
        this.goals = goals;
        this.storedData = storedData;
        this.reader = reader;
    }

    @GetMapping("/foods")
    public List<FoodDto> foods() {
        return foods.foods();
    }

    @PutMapping(path = "/foods/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public FoodDto saveFood(@PathVariable UUID id, @RequestBody byte[] body) {
        return foods.saveFood(id, NutritionRequest.body(body, FoodDto.class));
    }

    @DeleteMapping("/foods/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteFood(@PathVariable UUID id) {
        foods.deleteFood(id);
    }

    @GetMapping("/saved-meals")
    public List<SavedMealDto> meals() {
        return foods.meals();
    }

    @PutMapping(path = "/saved-meals/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public SavedMealDto saveMeal(@PathVariable UUID id, @RequestBody byte[] body) {
        return foods.saveMeal(id, NutritionRequest.body(body, SavedMealDto.class));
    }

    @DeleteMapping("/saved-meals/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMeal(@PathVariable UUID id) {
        foods.deleteMeal(id);
    }

    @PostMapping(path = "/saved-meals/{id}/log", consumes = MediaType.APPLICATION_JSON_VALUE)
    public NutritionDayDto log(@PathVariable UUID id, @RequestBody byte[] body) {
        SavedMealLogDto request = NutritionRequest.body(body, SavedMealLogDto.class);
        diary.log(id, foods.meal(id).items(), request);
        return diary.day(
                request.date(),
                goals.view(reader.bodyMeasurements(storedData.resourceJson(HevyResourceKind.BODY_MEASUREMENT)))
                        .targets());
    }
}
