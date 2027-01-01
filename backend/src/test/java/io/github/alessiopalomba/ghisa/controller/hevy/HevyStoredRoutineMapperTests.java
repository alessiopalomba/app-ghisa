package io.github.alessiopalomba.ghisa.controller.hevy;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alessiopalomba.ghisa.exception.HevyApiException;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditExerciseDto;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class HevyStoredRoutineMapperTests {

    private final HevyStoredRoutineMapper mapper = new HevyStoredRoutineMapper();

    private static String routine(String exercise) {
        return "{\"id\": \"r-1\", \"title\": \"Giorno\", \"updated_at\": \"2026-12-01T10:00:00Z\", \"exercises\": ["
                + exercise + "]}";
    }

    private RoutineEditExerciseDto first(String exercise) {
        return mapper.routine(routine(exercise)).exercises().get(0);
    }

    @Test
    void readsTheWholeRoutineWithEverythingTheUpdateSendsBack() {
        RoutineEditDto routine = mapper.routine(
                routine(
                        "{\"index\": 0, \"title\": \"Squat\", \"rest_seconds\": 120, "
                                + "\"exercise_template_id\": \"tmpl-squat\", \"superset_id\": 3, \"pinned_notes\": [{\"id\": \"n1\", \"content\": \"Pausa\"}, "
                                + "{\"id\": \"n2\", \"content\": \"RPE 7\"}], \"sets\": [{\"index\": 0, \"type\": \"warmup\", \"weight_kg\": 40, \"reps\": 8, "
                                + "\"rep_range\": null}, {\"index\": 1, \"type\": \"normal\", \"weight_kg\": 90.5, \"reps\": null, "
                                + "\"rep_range\": {\"start\": 6, \"end\": 8}, \"distance_meters\": 500, \"duration_seconds\": 90, \"custom_metric\": 2.5}]}"));

        assertThat(routine.id()).isEqualTo("r-1");
        assertThat(routine.title()).isEqualTo("Giorno");
        assertThat(routine.updatedAt()).isEqualTo(Instant.parse("2026-12-01T10:00:00Z"));
        RoutineEditExerciseDto exercise = routine.exercises().get(0);
        assertThat(exercise.templateId()).isEqualTo("tmpl-squat");
        assertThat(exercise.title()).isEqualTo("Squat");
        assertThat(exercise.supersetId()).isEqualTo(3);
        assertThat(exercise.restSeconds()).isEqualTo(120);
        assertThat(exercise.notes()).containsExactly("Pausa", "RPE 7");
        assertThat(exercise.sets().get(0).type()).isEqualTo("warmup");
        assertThat(exercise.sets().get(0).weightKg()).isEqualTo(40.0);
        assertThat(exercise.sets().get(0).reps()).isEqualTo(8);
        assertThat(exercise.sets().get(0).repRangeStart()).isNull();
        assertThat(exercise.sets().get(1).repRangeStart()).isEqualTo(6);
        assertThat(exercise.sets().get(1).repRangeEnd()).isEqualTo(8);
        assertThat(exercise.sets().get(1).distanceMeters()).isEqualTo(500);
        assertThat(exercise.sets().get(1).durationSeconds()).isEqualTo(90);
        assertThat(exercise.sets().get(1).customMetric()).isEqualTo(2.5);
    }

    @Test
    void anOlderRoutineWithOnlyANotesFieldGetsThatTextAsItsOneNote() {
        assertThat(first("{\"exercise_template_id\": \"t\", \"notes\": \"RPE 7\", \"sets\": []}")
                        .notes())
                .containsExactly("RPE 7");
    }

    @Test
    void pinnedNotesWinOverTheSingleNotesFieldAndBlankNotesAreDropped() {
        assertThat(first(
                                "{\"exercise_template_id\": \"t\", \"notes\": \"old\", \"pinned_notes\": [{\"content\": \"new\"}], \"sets\": []}")
                        .notes())
                .containsExactly("new");
        assertThat(first(
                                "{\"exercise_template_id\": \"t\", \"notes\": \" \", \"pinned_notes\": [{\"content\": \" \"}, {}], \"sets\": []}")
                        .notes())
                .isEmpty();
        assertThat(first("{\"exercise_template_id\": \"t\", \"notes\": null, \"sets\": []}")
                        .notes())
                .isEmpty();
    }

    @Test
    void theOlderSupersetNameStillWorks() {
        assertThat(first("{\"exercise_template_id\": \"t\", \"supersets_id\": 4, \"sets\": []}")
                        .supersetId())
                .isEqualTo(4);
        assertThat(first("{\"exercise_template_id\": \"t\", \"superset_id\": 2, \"supersets_id\": 4, \"sets\": []}")
                        .supersetId())
                .isEqualTo(2);
        assertThat(first("{\"exercise_template_id\": \"t\", \"supersets_id\": null, \"sets\": []}")
                        .supersetId())
                .isNull();
    }

    @Test
    void missingOptionalValuesAreNull() {
        RoutineEditExerciseDto exercise =
                first("{\"exercise_template_id\": \"t\", \"sets\": [{\"type\": \"normal\"}]}");

        assertThat(exercise.restSeconds()).isNull();
        assertThat(exercise.title()).isNull();
        assertThat(exercise.sets().get(0).weightKg()).isNull();
        assertThat(exercise.sets().get(0).repRangeStart()).isNull();
    }

    @Test
    void aRoutineWithoutAnExerciseListHasNoExercises() {
        assertThat(mapper.routine("{\"id\": \"r\", \"updated_at\": \"2026-12-01T10:00:00Z\"}")
                        .exercises())
                .isEmpty();
    }

    @Test
    void whatItCannotDoWithoutIsAnError() {
        assertThatThrownBy(() -> mapper.routine("not json"))
                .isInstanceOf(HevyApiException.class)
                .hasMessageContaining("not readable");
        assertThatThrownBy(() -> mapper.routine("{\"updated_at\": \"2026-12-01T10:00:00Z\"}"))
                .isInstanceOf(HevyApiException.class)
                .hasMessageContaining("id");
        assertThatThrownBy(() -> mapper.routine("{\"id\": \"r\"}"))
                .isInstanceOf(HevyApiException.class)
                .hasMessageContaining("updated_at");
        assertThatThrownBy(() -> mapper.routine("{\"id\": \"r\", \"updated_at\": \"yesterday\"}"))
                .isInstanceOf(HevyApiException.class)
                .hasMessageContaining("unreadable update time");
        assertThatThrownBy(() -> first("{\"sets\": []}"))
                .isInstanceOf(HevyApiException.class)
                .hasMessageContaining("exercise_template_id");
    }
}
