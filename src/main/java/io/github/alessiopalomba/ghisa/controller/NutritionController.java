package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.model.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.dto.BodyMeasurementDto;
import io.github.alessiopalomba.ghisa.model.dto.MealEntryDto;
import io.github.alessiopalomba.ghisa.model.dto.NutritionDayDto;
import io.github.alessiopalomba.ghisa.model.dto.NutritionExportDto;
import io.github.alessiopalomba.ghisa.model.dto.NutritionGoalDto;
import io.github.alessiopalomba.ghisa.model.dto.NutritionGoalViewDto;
import io.github.alessiopalomba.ghisa.service.FoodDiaryService;
import io.github.alessiopalomba.ghisa.service.FoodService;
import io.github.alessiopalomba.ghisa.service.NutritionGoalService;
import io.github.alessiopalomba.ghisa.service.StoredDataService;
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
    private final StoredDataService storedData;
    private final HevyStoredDataReader reader;

    public NutritionController(
            NutritionGoalService goals,
            FoodDiaryService diary,
            FoodService foods,
            StoredDataService storedData,
            HevyStoredDataReader reader) {
        this.goals = goals;
        this.diary = diary;
        this.foods = foods;
        this.storedData = storedData;
        this.reader = reader;
    }

    @GetMapping("/goal")
    public NutritionGoalViewDto goal() {
        return goals.view(measurements());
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

    private List<BodyMeasurementDto> measurements() {
        return reader.bodyMeasurements(storedData.resourceJson(HevyResourceKind.BODY_MEASUREMENT));
    }
}
