package io.github.alessiopalomba.hevyinsights.controller;

import io.github.alessiopalomba.hevyinsights.model.HevyResourceKind;
import io.github.alessiopalomba.hevyinsights.model.dto.BodyMeasurementDto;
import io.github.alessiopalomba.hevyinsights.model.dto.ExerciseDetailDto;
import io.github.alessiopalomba.hevyinsights.model.dto.ExerciseSummaryDto;
import io.github.alessiopalomba.hevyinsights.model.dto.ExerciseTemplateDto;
import io.github.alessiopalomba.hevyinsights.model.dto.MuscleVolumeDto;
import io.github.alessiopalomba.hevyinsights.model.dto.OverviewDto;
import io.github.alessiopalomba.hevyinsights.model.dto.RoutineDetailsDto;
import io.github.alessiopalomba.hevyinsights.model.dto.WorkoutDetailDto;
import io.github.alessiopalomba.hevyinsights.model.dto.WorkoutSummaryDto;
import io.github.alessiopalomba.hevyinsights.service.ExerciseMetricsService;
import io.github.alessiopalomba.hevyinsights.service.MuscleMetricsService;
import io.github.alessiopalomba.hevyinsights.service.StoredDataService;
import io.github.alessiopalomba.hevyinsights.service.WorkoutMetricsService;
import java.util.Comparator;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Read-only REST over the metrics (ADR 0015). Reads the stored Hevy JSON through the services, turns it into
 * our DTOs with {@link HevyStoredDataReader} and hands it to the metrics services. Never calls Hevy.
 */
@RestController
@RequestMapping("/api")
public class MetricsController {

    private final StoredDataService storedData;
    private final HevyStoredDataReader reader;
    private final WorkoutMetricsService workoutMetrics;
    private final ExerciseMetricsService exerciseMetrics;
    private final MuscleMetricsService muscleMetrics;

    public MetricsController(StoredDataService storedData, HevyStoredDataReader reader,
            WorkoutMetricsService workoutMetrics, ExerciseMetricsService exerciseMetrics,
            MuscleMetricsService muscleMetrics) {
        this.storedData = storedData;
        this.reader = reader;
        this.workoutMetrics = workoutMetrics;
        this.exerciseMetrics = exerciseMetrics;
        this.muscleMetrics = muscleMetrics;
    }

    @GetMapping("/overview")
    public OverviewDto overview() {
        return workoutMetrics.overview(reader.workouts(storedData.workoutJson()));
    }

    @GetMapping("/workouts")
    public List<WorkoutSummaryDto> workouts() {
        return workoutMetrics.summaries(reader.workouts(storedData.workoutJson()));
    }

    @GetMapping("/workouts/{id}")
    public WorkoutDetailDto workout(@PathVariable String id) {
        return workoutMetrics.detail(reader.workouts(storedData.workoutJson()), id);
    }

    @GetMapping("/exercises")
    public List<ExerciseSummaryDto> exercises() {
        return exerciseMetrics.summaries(reader.workouts(storedData.workoutJson()), templates());
    }

    @GetMapping("/exercises/{templateId}")
    public ExerciseDetailDto exercise(@PathVariable String templateId) {
        return exerciseMetrics.detail(templateId, reader.workouts(storedData.workoutJson()), templates(), routines());
    }

    @GetMapping("/muscles")
    public List<MuscleVolumeDto> muscles() {
        return muscleMetrics.weekly(reader.workouts(storedData.workoutJson()), templates());
    }

    @GetMapping("/routines")
    public List<RoutineDetailsDto> routinePlans() {
        return routines();
    }

    /** Oldest first. */
    @GetMapping("/measurements")
    public List<BodyMeasurementDto> measurements() {
        return reader.bodyMeasurements(storedData.resourceJson(HevyResourceKind.BODY_MEASUREMENT)).stream()
                .sorted(Comparator.comparing(BodyMeasurementDto::date)).toList();
    }

    private List<RoutineDetailsDto> routines() {
        return reader.routines(storedData.resourceJson(HevyResourceKind.ROUTINE));
    }

    private List<ExerciseTemplateDto> templates() {
        return reader.exerciseTemplates(storedData.resourceJson(HevyResourceKind.EXERCISE_TEMPLATE));
    }
}