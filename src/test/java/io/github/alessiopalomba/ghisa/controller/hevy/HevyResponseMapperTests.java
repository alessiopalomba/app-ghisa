package io.github.alessiopalomba.ghisa.controller.hevy;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alessiopalomba.ghisa.controller.hevy.HevyPageWalker.Page;
import io.github.alessiopalomba.ghisa.exception.HevyApiException;
import io.github.alessiopalomba.ghisa.model.dto.HevyResourceDto;
import io.github.alessiopalomba.ghisa.model.dto.HevyWorkoutDto;
import io.github.alessiopalomba.ghisa.model.dto.HevyWorkoutEventDto;
import java.time.Instant;
import org.junit.jupiter.api.Test;

/** JSON to DTO, with invented data shaped like the Hevy spec. */
class HevyResponseMapperTests {

    private static final String PATH = "/v1/test";

    private final HevyResponseMapper mapper = new HevyResponseMapper();

    @Test
    void workoutsPageKeepsIdUpdateTimeRawJsonAndPageCount() {
        Page<HevyWorkoutDto> page = mapper.workoutsPage(PATH, """
                {"page": 1, "page_count": 3, "workouts": [
                  {"id": "w-1", "updated_at": "2026-10-01T18:10:00Z", "title": "Push", "exercises": []}
                ]}
                """);

        assertThat(page.pageCount()).isEqualTo(3);
        assertThat(page.items()).singleElement().satisfies(workout -> {
            assertThat(workout.id()).isEqualTo("w-1");
            assertThat(workout.updatedAt()).isEqualTo(Instant.parse("2026-10-01T18:10:00Z"));
            assertThat(workout.rawJson()).contains("\"title\":\"Push\"");
        });
    }

    @Test
    void aCreatedFolderIsKeptWithItsNumericIdBareOrWrapped() {
        HevyResourceDto wrapped = mapper.routineFolder(
                PATH,
                "{\"routine_folder\": {\"id\": 42, \"title\": \"Push\", \"updated_at\": \"2026-10-01T18:10:00Z\"}}");
        assertThat(wrapped.id()).isEqualTo("42");
        assertThat(wrapped.updatedAt()).isEqualTo(Instant.parse("2026-10-01T18:10:00Z"));
        assertThat(wrapped.rawJson()).contains("\"title\":\"Push\"");
        HevyResourceDto bare = mapper.routineFolder(PATH, "{\"id\": 7, \"title\": \"Pull\"}");
        assertThat(bare.id()).isEqualTo("7");
        assertThat(bare.updatedAt()).as("optional").isNull();
    }

    @Test
    void aCreatedFolderWithoutANumericIdIsRejected() {
        assertThatThrownBy(() -> mapper.routineFolder(PATH, "{\"routine_folder\": {\"title\": \"Push\"}}"))
                .isInstanceOf(HevyApiException.class)
                .hasMessageContaining("numeric id");
        assertThatThrownBy(() -> mapper.routineFolder(PATH, "{\"id\": \"abc\"}"))
                .isInstanceOf(HevyApiException.class);
    }

    @Test
    void aPageOfFoldersKeepsEachOneWithItsId() {
        Page<HevyResourceDto> page = mapper.routineFoldersPage(PATH, """
                {"page": 1, "page_count": 2, "routine_folders": [
                  {"id": 11, "index": 0, "title": "Rientro", "updated_at": "2026-12-01T10:00:00Z"},
                  {"id": 12, "index": 1, "title": "Massa"}
                ]}
                """);

        assertThat(page.pageCount()).isEqualTo(2);
        assertThat(page.items()).extracting(HevyResourceDto::id).containsExactly("11", "12");
        assertThat(page.items().get(1).updatedAt()).isNull();
    }

    @Test
    void missingPageCountMeansNoFurtherPages() {
        assertThat(mapper.workoutsPage(PATH, "{\"workouts\": []}").pageCount()).isZero();
    }

    @Test
    void eventsPageMapsUpdatedAndDeletedWithOptionalDeletedAt() {
        Page<HevyWorkoutEventDto> page = mapper.workoutEventsPage(PATH, """
                {"page_count": 1, "events": [
                  {"type": "updated", "workout": {"id": "w-2", "updated_at": "2026-10-04T09:00:00Z"}},
                  {"type": "deleted", "id": "w-1", "deleted_at": "2026-10-02T12:00:00Z"},
                  {"type": "deleted", "id": "w-0"}
                ]}
                """);

        assertThat(page.items()).hasSize(3);
        assertThat(page.items().get(0)).isInstanceOf(HevyWorkoutEventDto.Updated.class);
        assertThat(page.items().get(1))
                .isEqualTo(new HevyWorkoutEventDto.Deleted("w-1", Instant.parse("2026-10-02T12:00:00Z")));
        assertThat(page.items().get(2)).isEqualTo(new HevyWorkoutEventDto.Deleted("w-0", null));
    }

    @Test
    void unreadableJsonNamesThePath() {
        assertThatThrownBy(() -> mapper.workoutsPage(PATH, "not json"))
                .isInstanceOf(HevyApiException.class)
                .hasMessage("Hevy returned unreadable JSON on " + PATH);
    }

    @Test
    void missingItemsArrayIsRejected() {
        assertThatThrownBy(() -> mapper.workoutsPage(PATH, "{\"page_count\": 1}"))
                .isInstanceOf(HevyApiException.class)
                .hasMessage("Hevy response lacks field: workouts");
    }

    @Test
    void workoutWithoutIdIsRejected() {
        assertThatThrownBy(
                        () -> mapper.workoutsPage(PATH, "{\"workouts\": [{\"updated_at\": \"2026-10-01T18:10:00Z\"}]}"))
                .isInstanceOf(HevyApiException.class)
                .hasMessage("Hevy response lacks field: id");
    }

    @Test
    void nonTextIdIsRejected() {
        assertThatThrownBy(() -> mapper.workoutsPage(
                        PATH, "{\"workouts\": [{\"id\": 7, \"updated_at\": \"2026-10-01T18:10:00Z\"}]}"))
                .isInstanceOf(HevyApiException.class)
                .hasMessage("Hevy field is not a string: id");
    }

    @Test
    void unreadableTimestampIsRejected() {
        assertThatThrownBy(() ->
                        mapper.workoutsPage(PATH, "{\"workouts\": [{\"id\": \"w-1\", \"updated_at\": \"yesterday\"}]}"))
                .isInstanceOf(HevyApiException.class)
                .hasMessage("Hevy returned an unreadable timestamp: yesterday");
    }

    @Test
    void unknownEventTypeIsRejected() {
        assertThatThrownBy(() -> mapper.workoutEventsPage(PATH, "{\"events\": [{\"type\": \"merged\"}]}"))
                .isInstanceOf(HevyApiException.class)
                .hasMessage("Unknown Hevy workout event type: merged");
    }

    @Test
    void routinesPageNeedsIdAndUpdateTime() {
        Page<HevyResourceDto> page = mapper.routinesPage(PATH, """
                {"page_count": 1, "routines": [{"id": "r-1", "updated_at": "2026-10-05T08:00:00Z", "title": "Lower"}]}
                """);

        assertThat(page.items()).singleElement().satisfies(routine -> {
            assertThat(routine.id()).isEqualTo("r-1");
            assertThat(routine.updatedAt()).isEqualTo(Instant.parse("2026-10-05T08:00:00Z"));
            assertThat(routine.rawJson()).contains("\"title\":\"Lower\"");
        });
        assertThatThrownBy(() -> mapper.routinesPage(PATH, "{\"routines\": [{\"id\": \"r-1\"}]}"))
                .isInstanceOf(HevyApiException.class)
                .hasMessage("Hevy response lacks field: updated_at");
    }

    @Test
    void bodyMeasurementsAreKeyedByDateAndHaveNoUpdateTime() {
        Page<HevyResourceDto> page = mapper.bodyMeasurementsPage(PATH, """
                {"page_count": 1, "body_measurements": [{"date": "2026-10-03", "weight_kg": 80.5}]}
                """);

        assertThat(page.items()).singleElement().satisfies(measurement -> {
            assertThat(measurement.id()).isEqualTo("2026-10-03");
            assertThat(measurement.updatedAt()).isNull();
        });
        assertThatThrownBy(() -> mapper.bodyMeasurementsPage(PATH, "{\"body_measurements\": [{}]}"))
                .isInstanceOf(HevyApiException.class)
                .hasMessage("Hevy response lacks field: date");
    }

    @Test
    void exerciseTemplatesAreKeyedById() {
        Page<HevyResourceDto> page = mapper.exerciseTemplatesPage(PATH, """
                {"page_count": 5, "exercise_templates": [{"id": "t-1", "title": "Squat"}]}
                """);

        assertThat(page.pageCount()).isEqualTo(5);
        assertThat(page.items())
                .singleElement()
                .satisfies(template -> assertThat(template.id()).isEqualTo("t-1"));
        assertThatThrownBy(() -> mapper.exerciseTemplatesPage(PATH, "{\"exercise_templates\": [{}]}"))
                .isInstanceOf(HevyApiException.class)
                .hasMessage("Hevy response lacks field: id");
    }
}
