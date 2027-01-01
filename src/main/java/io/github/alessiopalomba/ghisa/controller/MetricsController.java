package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.model.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.dto.BodyMeasurementDto;
import io.github.alessiopalomba.ghisa.model.dto.ExerciseDetailDto;
import io.github.alessiopalomba.ghisa.model.dto.ExerciseSummaryDto;
import io.github.alessiopalomba.ghisa.model.dto.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.MuscleVolumeDto;
import io.github.alessiopalomba.ghisa.model.dto.OverviewDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.WorkoutDetailDto;
import io.github.alessiopalomba.ghisa.model.dto.WorkoutSummaryDto;
import io.github.alessiopalomba.ghisa.service.ExerciseMetricsService;
import io.github.alessiopalomba.ghisa.service.HevyLinks;
import io.github.alessiopalomba.ghisa.service.MuscleMetricsService;
import io.github.alessiopalomba.ghisa.service.OwnRoutineService;
import io.github.alessiopalomba.ghisa.service.OwnRoutineViews;
import io.github.alessiopalomba.ghisa.service.StoredDataService;
import io.github.alessiopalomba.ghisa.service.WorkoutMetricsService;
import java.util.Comparator;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Read-only REST over the metrics (ADR 0015). Takes the workouts from {@link AllWorkouts} and the rest of the stored
 * Hevy JSON through {@link HevyStoredDataReader}, and hands them to the metrics services. Never calls Hevy.
 */
@RestController
@RequestMapping("/api")
public class MetricsController {

    private final ExerciseCatalog catalog;
    private final StoredDataService storedData;
    private final Measurements measurements;
    private final HevyStoredDataReader reader;
    private final AllWorkouts allWorkouts;
    private final WorkoutMetricsService workoutMetrics;
    private final ExerciseMetricsService exerciseMetrics;
    private final MuscleMetricsService muscleMetrics;

    private final OwnRoutineService ownRoutines;

    public MetricsController(
            StoredDataService storedData,
            Measurements measurements,
            HevyStoredDataReader reader,
            AllWorkouts allWorkouts,
            WorkoutMetricsService workoutMetrics,
            ExerciseMetricsService exerciseMetrics,
            MuscleMetricsService muscleMetrics,
            ExerciseCatalog catalog,
            OwnRoutineService ownRoutines) {
        this.ownRoutines = ownRoutines;
        this.catalog = catalog;
        this.storedData = storedData;
        this.measurements = measurements;
        this.reader = reader;
        this.allWorkouts = allWorkouts;
        this.workoutMetrics = workoutMetrics;
        this.exerciseMetrics = exerciseMetrics;
        this.muscleMetrics = muscleMetrics;
    }

    @GetMapping("/overview")
    public OverviewDto overview() {
        return workoutMetrics.overview(allWorkouts.byRoutine());
    }

    @GetMapping("/workouts")
    public List<WorkoutSummaryDto> workouts() {
        return workoutMetrics.summaries(allWorkouts.list());
    }

    @GetMapping("/workouts/{id}")
    public WorkoutDetailDto workout(@PathVariable String id) {
        return workoutMetrics.detail(allWorkouts.list(), id);
    }

    @GetMapping("/exercises")
    public List<ExerciseSummaryDto> exercises() {
        return exerciseMetrics.summaries(allWorkouts.list(), templates());
    }

    @GetMapping("/exercises/{templateId}")
    public ExerciseDetailDto exercise(@PathVariable String templateId) {
        return exerciseMetrics.detail(
                HevyLinks.ghisaId(templateId),
                allWorkouts.list(),
                templates(),
                OwnRoutineViews.details(ownRoutines.list()));
    }

    @GetMapping("/muscles")
    public List<MuscleVolumeDto> muscles() {
        return muscleMetrics.weekly(allWorkouts.list(), templates());
    }

    @GetMapping("/routines")
    public List<RoutineDetailsDto> routinePlans() {
        return routines();
    }

    /** Oldest first. */
    @GetMapping("/measurements")
    public List<BodyMeasurementDto> measurements() {
        return measurements.all().stream()
                .sorted(Comparator.comparing(BodyMeasurementDto::date))
                .toList();
    }

    private List<RoutineDetailsDto> routines() {
        return reader.routines(storedData.resourceJson(HevyResourceKind.ROUTINE));
    }

    private List<ExerciseTemplateDto> templates() {
        return catalog.list();
    }
}
