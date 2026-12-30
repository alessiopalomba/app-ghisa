package io.github.alessiopalomba.ghisa.controller.hevy;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.model.dto.RoutineEditExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineEditSetDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineUpdateRequestDto;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class HevyRoutineJsonWriterTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private final HevyRoutineJsonWriter writer = new HevyRoutineJsonWriter();

    private JsonNode body(RoutineEditExerciseDto... exercises) throws Exception {
        return JSON.readTree(writer.updateBody(
                new RoutineUpdateRequestDto("Giorno gambe", Instant.EPOCH, List.of(exercises)), null));
    }

    @Test
    void sendsEveryFieldWeKnowOfAnExerciseAndItsSets() throws Exception {
        JsonNode routine = body(new RoutineEditExerciseDto(
                        "tmpl-squat",
                        "Squat",
                        2,
                        150,
                        List.of("Pausa in buca", "RPE 7"),
                        List.of(
                                new RoutineEditSetDto("warmup", 40.0, 8, null, null, null, null, null),
                                new RoutineEditSetDto("normal", 90.5, null, 6, 8, null, null, null),
                                new RoutineEditSetDto("failure", null, null, null, null, 500, 90, 12.0))))
                .path("routine");

        assertThat(routine.path("title").asString()).isEqualTo("Giorno gambe");
        assertThat(routine.has("folder_id")).as("the folder is left alone").isFalse();
        assertThat(routine.has("notes"))
                .as("routine notes cannot be read, so they are not sent")
                .isFalse();
        JsonNode exercise = routine.path("exercises").get(0);
        assertThat(exercise.path("exercise_template_id").asString()).isEqualTo("tmpl-squat");
        assertThat(exercise.path("superset_id").asInt()).isEqualTo(2);
        assertThat(exercise.path("rest_seconds").asInt()).isEqualTo(150);
        assertThat(exercise.has("title")).as("the title is display only").isFalse();
        assertThat(exercise.has("notes")).isFalse();
        assertThat(exercise.path("pinned_notes").get(0).path("content").asString())
                .isEqualTo("Pausa in buca");
        assertThat(exercise.path("pinned_notes").get(1).path("content").asString())
                .isEqualTo("RPE 7");
        JsonNode warmup = exercise.path("sets").get(0);
        assertThat(warmup.path("type").asString()).isEqualTo("warmup");
        assertThat(warmup.path("weight_kg").asDouble()).isEqualTo(40.0);
        assertThat(warmup.path("reps").asInt()).isEqualTo(8);
        assertThat(warmup.path("rep_range").isObject())
                .as("an update never sends a null range: Hevy refuses it")
                .isTrue();
        assertThat(warmup.path("rep_range").path("start").isNull()).isTrue();
        assertThat(warmup.path("rep_range").path("end").isNull()).isTrue();
        assertThat(warmup.path("distance_meters").isNull()).isTrue();
        JsonNode ranged = exercise.path("sets").get(1);
        assertThat(ranged.path("weight_kg").asDouble()).isEqualTo(90.5);
        assertThat(ranged.path("reps").isNull()).isTrue();
        assertThat(ranged.path("rep_range").path("start").asInt()).isEqualTo(6);
        assertThat(ranged.path("rep_range").path("end").asInt()).isEqualTo(8);
        JsonNode timed = exercise.path("sets").get(2);
        assertThat(timed.path("distance_meters").asInt()).isEqualTo(500);
        assertThat(timed.path("duration_seconds").asInt()).isEqualTo(90);
        assertThat(timed.path("custom_metric").asDouble()).isEqualTo(12.0);
    }

    @Test
    void aCreationSendsNoRangeAsNullAndKeepsTheRestOfTheUpdateBody() throws Exception {
        RoutineUpdateRequestDto request = new RoutineUpdateRequestDto(
                "Nuova",
                null,
                List.of(new RoutineEditExerciseDto(
                        "tmpl-bench",
                        "x",
                        null,
                        90,
                        List.of("n"),
                        List.of(
                                new RoutineEditSetDto("normal", 50.0, 8, null, null, null, null, null),
                                new RoutineEditSetDto("normal", 50.0, null, 6, 8, null, null, null)))));

        JsonNode sets = JSON.readTree(writer.createBody(request))
                .path("routine")
                .path("exercises")
                .get(0)
                .path("sets");

        assertThat(sets.get(0).path("rep_range").isNull())
                .as("no range is null on a creation")
                .isTrue();
        assertThat(sets.get(1).path("rep_range").path("start").asInt()).isEqualTo(6);
        assertThat(sets.get(1).path("rep_range").path("end").asInt()).isEqualTo(8);
        assertThat(JSON.readTree(writer.createBody(request))
                        .path("routine")
                        .path("title")
                        .asString())
                .isEqualTo("Nuova");
    }

    @Test
    void aFolderIsNamedAndARoutineIsPutInsideItByNumber() throws Exception {
        RoutineUpdateRequestDto request = new RoutineUpdateRequestDto(
                "Giorno 1",
                null,
                List.of(new RoutineEditExerciseDto(
                        "tmpl-bench",
                        "x",
                        null,
                        90,
                        List.of(),
                        List.of(new RoutineEditSetDto("normal", 50.0, 8, null, null, null, null, null)))));

        assertThat(JSON.readTree(writer.folderBody("Rientro"))
                        .path("routine_folder")
                        .path("title")
                        .asString())
                .isEqualTo("Rientro");
        JsonNode inFolder = JSON.readTree(writer.createBody(request, 42)).path("routine");
        assertThat(inFolder.path("folder_id").isNumber()).isTrue();
        assertThat(inFolder.path("folder_id").asLong()).isEqualTo(42);
        assertThat(JSON.readTree(writer.createBody(request)).path("routine").has("folder_id"))
                .as("none: Hevy's default folder")
                .isFalse();
        assertThat(JSON.readTree(writer.updateBody(request, null))
                        .path("routine")
                        .has("folder_id"))
                .as("no folder: none is sent")
                .isFalse();
        assertThat(JSON.readTree(writer.updateBody(request, 7L))
                        .path("routine")
                        .path("folder_id")
                        .asLong())
                .as("an update keeps the routine in its folder")
                .isEqualTo(7);
    }

    @Test
    void emptyNotesAndMissingValuesAreSentAsEmptyAndNull() throws Exception {
        JsonNode exercise = body(new RoutineEditExerciseDto(
                        "tmpl-bench",
                        "x",
                        null,
                        null,
                        List.of(),
                        List.of(new RoutineEditSetDto("normal", null, null, null, 10, null, null, null))))
                .path("routine")
                .path("exercises")
                .get(0);

        assertThat(exercise.path("superset_id").isNull()).isTrue();
        assertThat(exercise.path("rest_seconds").isNull()).isTrue();
        assertThat(exercise.path("pinned_notes").isArray()).isTrue();
        assertThat(exercise.path("pinned_notes")).isEmpty();
        JsonNode range = exercise.path("sets").get(0).path("rep_range");
        assertThat(range.path("start").isNull())
                .as("only the end of the range given")
                .isTrue();
        assertThat(range.path("end").asInt()).isEqualTo(10);
    }

    @Test
    void keepsTheOrderOfTheExercises() throws Exception {
        JsonNode exercises = body(
                        new RoutineEditExerciseDto("a", "x", null, null, List.of(), List.of()),
                        new RoutineEditExerciseDto("b", "x", null, null, List.of(), List.of()),
                        new RoutineEditExerciseDto("c", "x", null, null, List.of(), List.of()))
                .path("routine")
                .path("exercises");

        assertThat(exercises).hasSize(3);
        assertThat(exercises.get(0).path("exercise_template_id").asString()).isEqualTo("a");
        assertThat(exercises.get(2).path("exercise_template_id").asString()).isEqualTo("c");
    }
}
