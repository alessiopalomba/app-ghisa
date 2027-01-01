package io.github.alessiopalomba.ghisa.controller.nutrition;

import io.github.alessiopalomba.ghisa.controller.profile.Measurements;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.MealEntryDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.MealItemDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionDayDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionExportDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionGoalDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionGoalViewDto;
import io.github.alessiopalomba.ghisa.service.nutrition.FoodDiaryService;
import io.github.alessiopalomba.ghisa.service.nutrition.FoodService;
import io.github.alessiopalomba.ghisa.service.nutrition.NutritionGoalService;
import io.github.alessiopalomba.ghisa.service.nutrition.NutritionRequest;
import java.time.LocalDate;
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

/** Nutrition goal, food diary and export (ADR 0030). Nothing leaves this application. */
@RestController
@RequestMapping("/api/nutrition")
public class NutritionController {

    private final NutritionGoalService goals;
    private final FoodDiaryService diary;
    private final FoodService foods;
    private final Measurements measurements;

    public NutritionController(
            NutritionGoalService goals, FoodDiaryService diary, FoodService foods, Measurements measurements) {
        this.goals = goals;
        this.diary = diary;
        this.foods = foods;
        this.measurements = measurements;
    }

    @GetMapping("/goal")
    public NutritionGoalViewDto goal() {
        return goals.view(measurements.all());
    }

    @PutMapping(path = "/goal", consumes = MediaType.APPLICATION_JSON_VALUE)
    public NutritionGoalViewDto saveGoal(@RequestBody byte[] body) {
        goals.save(NutritionRequest.body(body, NutritionGoalDto.class));
        return goal();
    }

    @GetMapping("/days/{date}")
    public NutritionDayDto day(@PathVariable String date) {
        return day(NutritionRequest.date(date));
    }

    @GetMapping("/eaten")
    public List<MealItemDto> eaten() {
        return diary.eaten();
    }

    /** The body is ignored but must be JSON ({@code {}}), like every write. */
    @PostMapping(path = "/days/{date}/copy-from/{other}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public NutritionDayDto copy(@PathVariable String date, @PathVariable String other) {
        LocalDate to = NutritionRequest.date(date);
        diary.copy(to, NutritionRequest.date(other));
        return day(to);
    }

    @PutMapping(path = "/entries/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public MealEntryDto saveEntry(@PathVariable UUID id, @RequestBody byte[] body) {
        return diary.save(id, NutritionRequest.body(body, MealEntryDto.class));
    }

    @DeleteMapping("/entries/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteEntry(@PathVariable UUID id) {
        diary.delete(id);
    }

    @GetMapping("/export")
    public NutritionExportDto export() {
        return new NutritionExportDto(goals.saved(), foods.foods(), diary.all(), foods.meals());
    }

    private NutritionDayDto day(LocalDate date) {
        return diary.day(date, goal().targets());
    }
}
