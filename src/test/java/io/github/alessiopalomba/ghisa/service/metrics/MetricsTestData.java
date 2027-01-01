package io.github.alessiopalomba.ghisa.service.metrics;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.history.SetDto;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineExerciseDto;
import io.github.alessiopalomba.ghisa.model.history.WorkoutSource;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

/** Invented data shared by the metrics tests: three workouts, three exercises, one routine. */
public final class MetricsTestData {

    public static final GhisaProperties PROPERTIES = new GhisaProperties(UUID.randomUUID(), ZoneId.of("Europe/Rome"));

    public static final String SQUAT = "t-squat";
    static final String CURL = "t-curl";
    static final String PLANK = "t-plank";

    /** Monday 2026-11-02: warm-up 40x10, two working 100x5, and a curl 40x10. Volume 1400, 55 minutes. */
    static final WorkoutDetailsDto W1 = new WorkoutDetailsDto(
            "w1",
            "Lower",
            "r1",
            Instant.parse("2026-11-02T18:00:00Z"),
            Instant.parse("2026-11-02T18:55:00Z"),
            List.of(
                    set(0, SQUAT, "Squat", 0, "warmup", 40.0, 10), set(0, SQUAT, "Squat", 1, "normal", 100.0, 5),
                    set(0, SQUAT, "Squat", 2, "normal", 100.0, 5), set(1, CURL, "Leg Curl", 0, "normal", 40.0, 10)),
            WorkoutSource.HEVY);

    /** Monday 2026-11-09: squat 105x5 and 105x4. Volume 945, 60 minutes. */
    static final WorkoutDetailsDto W2 = new WorkoutDetailsDto(
            "w2",
            "Lower",
            "r1",
            Instant.parse("2026-11-09T18:00:00Z"),
            Instant.parse("2026-11-09T19:00:00Z"),
            List.of(set(0, SQUAT, "Squat", 0, "normal", 105.0, 5), set(0, SQUAT, "Squat", 1, "normal", 105.0, 4)),
            WorkoutSource.HEVY);

    /** Monday 2026-11-23, no routine, no end time: one plank of 45 seconds. */
    static final WorkoutDetailsDto W3 = new WorkoutDetailsDto(
            "w3",
            "Core",
            null,
            Instant.parse("2026-11-23T18:00:00Z"),
            null,
            List.of(new SetDto(0, PLANK, "Plank", 0, "normal", null, null, 45, null, null, null)),
            WorkoutSource.HEVY);

    public static final List<WorkoutDetailsDto> WORKOUTS = List.of(W1, W3, W2);

    public static final List<ExerciseTemplateDto> TEMPLATES = List.of(
            new ExerciseTemplateDto(
                    SQUAT,
                    "Squat (Barbell)",
                    "weight_reps",
                    "quadriceps",
                    List.of("glutes"),
                    "barbell",
                    false,
                    false,
                    List.of()),
            new ExerciseTemplateDto(
                    CURL,
                    "Seated Leg Curl",
                    "weight_reps",
                    "hamstrings",
                    List.of(),
                    "machine",
                    false,
                    false,
                    List.of()),
            new ExerciseTemplateDto(
                    PLANK, "Plank", "duration", "abdominals", List.of(), "none", false, false, List.of()));

    public static final List<RoutineDetailsDto> ROUTINES = List.of(new RoutineDetailsDto(
            "r1",
            "Lower",
            null,
            List.of(
                    new RoutineExerciseDto(0, SQUAT, "Squat", 150, null, 4),
                    new RoutineExerciseDto(1, CURL, "Leg Curl", null, null, 3))));

    private MetricsTestData() {}

    public static SetDto set(
            int exercise, String template, String title, int index, String type, Double weight, Integer reps) {
        return new SetDto(exercise, template, title, index, type, weight, reps, null, null, null, null);
    }
}
