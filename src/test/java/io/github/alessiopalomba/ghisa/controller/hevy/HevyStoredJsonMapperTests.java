package io.github.alessiopalomba.ghisa.controller.hevy;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alessiopalomba.ghisa.exception.HevyApiException;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.history.SetDto;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.BodyMeasurementDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineFolderDto;
import java.time.Instant;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

/** Stored JSON to our DTOs, with invented data shaped like the Hevy responses. */
class HevyStoredJsonMapperTests {

    private final HevyStoredJsonMapper mapper = new HevyStoredJsonMapper();

    @Test
    void workoutFlattensExercisesIntoSets() {
        WorkoutDetailsDto workout = mapper.workout("""
                {"id": "w-1", "title": "Push", "routine_id": "r-1",
                 "start_time": "2026-10-01T17:00:00Z", "end_time": "2026-10-01T18:05:00Z",
                 "exercises": [
                   {"index": 0, "title": "Bench Press", "exercise_template_id": "t-bench", "sets": [
                     {"index": 0, "type": "warmup", "weight_kg": 40, "reps": 10},
                     {"index": 1, "type": "normal", "weight_kg": 80.5, "reps": 5, "rpe": 8.5}]},
                   {"index": 1, "title": "Plank", "exercise_template_id": "t-plank", "sets": [
                     {"index": 0, "type": "normal", "duration_seconds": 45, "distance_meters": 2}]}]}
                """);

        assertThat(workout.id()).isEqualTo("w-1");
        assertThat(workout.title()).isEqualTo("Push");
        assertThat(workout.routineId()).isEqualTo("r-1");
        assertThat(workout.startTime()).isEqualTo(Instant.parse("2026-10-01T17:00:00Z"));
        assertThat(workout.endTime()).isEqualTo(Instant.parse("2026-10-01T18:05:00Z"));
        assertThat(workout.sets()).hasSize(3);
        assertThat(workout.sets().get(1))
                .isEqualTo(new SetDto(0, "t-bench", "Bench Press", 1, "normal", 80.5, 5, null, null, 8.5, null));
        assertThat(workout.sets().get(2))
                .isEqualTo(new SetDto(1, "t-plank", "Plank", 0, "normal", null, null, 45, 2.0, null, null));
    }

    @Test
    void workoutOptionalFieldsMayBeMissingOrNull() {
        WorkoutDetailsDto workout =
                mapper.workout("{\"id\": \"w-1\", \"routine_id\": null, \"start_time\": \"2026-10-01T17:00:00Z\"}");

        assertThat(workout.title()).isNull();
        assertThat(workout.routineId()).isNull();
        assertThat(workout.endTime()).isNull();
        assertThat(workout.sets()).isEmpty();
    }

    @Test
    void workoutWithoutWhatItCannotDoWithoutIsAnError() {
        assertThatThrownBy(() -> mapper.workout("{\"start_time\": \"2026-10-01T17:00:00Z\"}"))
                .isInstanceOf(HevyApiException.class)
                .hasMessage("Stored Hevy JSON lacks field: id");
        assertThatThrownBy(() -> mapper.workout("{\"id\": \"w\"}"))
                .isInstanceOf(HevyApiException.class)
                .hasMessage("Stored Hevy JSON lacks field: start_time");
        assertThatThrownBy(() -> mapper.workout("{\"id\": \"w\", \"start_time\": \"yesterday\"}"))
                .isInstanceOf(HevyApiException.class)
                .hasMessage("Stored Hevy JSON has an unreadable timestamp: yesterday");
        assertThatThrownBy(
                        () -> mapper.workout(
                                "{\"id\": \"w\", \"start_time\": \"2026-10-01T17:00:00Z\", \"exercises\": [{\"sets\": [{\"index\": 0}]}]}"))
                .isInstanceOf(HevyApiException.class)
                .hasMessage("Stored Hevy JSON lacks field: type");
        assertThatThrownBy(() -> mapper.workout("not json"))
                .isInstanceOf(HevyApiException.class)
                .hasMessage("Stored Hevy JSON is unreadable");
    }

    @Test
    void routineKnowsItsFolderOrNone() {
        assertThat(mapper.routine("{\"id\": \"r-1\", \"folder_id\": 42, \"exercises\": []}")
                        .folderId())
                .isEqualTo(42L);
        assertThat(mapper.routine("{\"id\": \"r-1\", \"folder_id\": null, \"exercises\": []}")
                        .folderId())
                .isNull();
        assertThat(mapper.routine("{\"id\": \"r-1\", \"exercises\": []}").folderId())
                .isNull();
    }

    @Test
    void routineFolderKeepsIdTitleAndHevyOrder() {
        RoutineFolderDto folder = mapper.routineFolder("{\"id\": 11, \"index\": 2, \"title\": \"Rientro\"}");

        assertThat(folder).isEqualTo(new RoutineFolderDto(11, "Rientro", 2));
        assertThat(mapper.routineFolder("{\"id\": 12, \"title\": \"Massa\"}").index())
                .isNull();
    }

    @Test
    void routineKeepsThePlannedRestPerExercise() {
        RoutineDetailsDto routine = mapper.routine("""
                {"id": "r-1", "title": "Lower", "exercises": [
                  {"index": 0, "title": "Squat", "exercise_template_id": "t-squat", "rest_seconds": 150,
                   "notes": "RPE 7", "sets": [{"index": 0}, {"index": 1}]},
                  {"index": 1, "title": "Curl", "exercise_template_id": "t-curl", "sets": []}]}
                """);

        assertThat(routine.id()).isEqualTo("r-1");
        assertThat(routine.title()).isEqualTo("Lower");
        assertThat(routine.exercises()).hasSize(2);
        assertThat(routine.exercises().getFirst().restSeconds()).isEqualTo(150);
        assertThat(routine.exercises().getFirst().notes()).isEqualTo("RPE 7");
        assertThat(routine.exercises().getFirst().plannedSets()).isEqualTo(2);
        assertThat(routine.exercises().get(1).restSeconds()).isNull();
        assertThat(routine.exercises().get(1).index()).isEqualTo(1);
    }

    @Test
    void exerciseTemplateKeepsMusclesAndEquipment() {
        ExerciseTemplateDto template = mapper.exerciseTemplate("""
                {"id": "t-1", "title": "Squat", "type": "weight_reps", "primary_muscle_group": "quadriceps",
                 "secondary_muscle_groups": ["glutes", "hamstrings"], "equipment": "barbell", "is_custom": true}
                """);

        assertThat(template)
                .isEqualTo(new ExerciseTemplateDto(
                        "t-1",
                        "Squat",
                        "weight_reps",
                        "quadriceps",
                        java.util.List.of("glutes", "hamstrings"),
                        "barbell",
                        true,
                        true,
                        java.util.List.of()));
        assertThat(mapper.exerciseTemplate("{\"id\": \"t-2\"}").custom()).isFalse();
        assertThat(mapper.exerciseTemplate("{\"id\": \"t-2\"}").selectable()).isFalse();
        assertThat(mapper.exerciseTemplate("{\"id\": \"t-2\"}").secondaryMuscleGroups())
                .isEmpty();
    }

    @Test
    void bodyMeasurementKeepsEveryNumberOfTheDay() {
        BodyMeasurementDto measurement = mapper.bodyMeasurement("""
                {"id": "m-1", "date": "2026-10-10", "weight_kg": 80.1, "waist": 85, "note": "text",
                 "created_at": "2026-10-10T07:00:00Z", "left_bicep_cm": null}
                """);

        assertThat(measurement.date()).isEqualTo(LocalDate.of(2026, 10, 10));
        assertThat(measurement.values())
                .containsOnlyKeys("weight_kg", "waist")
                .containsEntry("weight_kg", 80.1)
                .containsEntry("waist", 85.0);
        assertThatThrownBy(() -> mapper.bodyMeasurement("{\"date\": \"10/10/2026\"}"))
                .isInstanceOf(HevyApiException.class)
                .hasMessage("Stored measurement has an unreadable date");
    }
}
