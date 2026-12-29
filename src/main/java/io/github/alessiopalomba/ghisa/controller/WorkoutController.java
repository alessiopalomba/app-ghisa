package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.model.dto.LastSetsDto;
import io.github.alessiopalomba.ghisa.model.dto.OwnWorkoutDto;
import io.github.alessiopalomba.ghisa.model.dto.WorkoutDetailDto;
import io.github.alessiopalomba.ghisa.model.dto.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.service.ExerciseMetricsService;
import io.github.alessiopalomba.ghisa.service.OwnWorkoutService;
import io.github.alessiopalomba.ghisa.service.WorkoutMetricsService;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Recording workouts in Ghisa (ADR 0028). Never calls Hevy. */
@RestController
@RequestMapping("/api")
public class WorkoutController {

    private final OwnWorkoutService ownWorkouts;
    private final AllWorkouts allWorkouts;
    private final WorkoutMetricsService workoutMetrics;
    private final ExerciseMetricsService exerciseMetrics;

    public WorkoutController(OwnWorkoutService ownWorkouts, AllWorkouts allWorkouts,
            WorkoutMetricsService workoutMetrics, ExerciseMetricsService exerciseMetrics) {
        this.ownWorkouts = ownWorkouts;
        this.allWorkouts = allWorkouts;
        this.workoutMetrics = workoutMetrics;
        this.exerciseMetrics = exerciseMetrics;
    }

    @PutMapping(path = "/workouts/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public WorkoutDetailDto save(@PathVariable UUID id, @RequestBody OwnWorkoutDto workout) {
        WorkoutDetailsDto saved = ownWorkouts.save(id, workout);
        return workoutMetrics.detail(List.of(saved), saved.id());
    }

    @DeleteMapping("/workouts/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        ownWorkouts.delete(id);
    }

    @GetMapping("/workouts/export")
    public List<OwnWorkoutDto> export() {
        return ownWorkouts.export();
    }

    @GetMapping("/last-sets")
    public List<LastSetsDto> lastSets() {
        return exerciseMetrics.lastSets(allWorkouts.list());
    }
}
