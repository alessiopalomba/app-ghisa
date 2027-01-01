package io.github.alessiopalomba.ghisa.controller.hevy;

import io.github.alessiopalomba.ghisa.exception.HevyApiException;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditSetDto;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Reads a stored routine (Hevy's original JSON) into the full view the editor needs, with every field the update
 * sends back. Notes come from {@code pinned_notes}; an older routine that only has {@code notes} gets that text as
 * its one note. Public only for {@code HevyStoredDataReader} ({@code LayerDependencyTests} checks it).
 */
public class HevyStoredRoutineMapper {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    public RoutineEditDto routine(String json) {
        JsonNode node = parse(json);
        List<RoutineEditExerciseDto> exercises = new ArrayList<>();
        for (JsonNode exercise : node.path("exercises")) {
            exercises.add(exercise(exercise));
        }
        return new RoutineEditDto(requiredText(node, "id"), text(node, "title"), updatedAt(node), exercises);
    }

    private static RoutineEditExerciseDto exercise(JsonNode node) {
        List<RoutineEditSetDto> sets = new ArrayList<>();
        for (JsonNode set : node.path("sets")) {
            JsonNode range = set.path("rep_range");
            sets.add(new RoutineEditSetDto(
                    text(set, "type"),
                    number(set, "weight_kg"),
                    integer(set, "reps"),
                    integer(range, "start"),
                    integer(range, "end"),
                    integer(set, "distance_meters"),
                    integer(set, "duration_seconds"),
                    number(set, "custom_metric")));
        }
        // Hevy's older name for the superset field was supersets_id.
        Integer superset =
                integer(node, "superset_id") != null ? integer(node, "superset_id") : integer(node, "supersets_id");
        return new RoutineEditExerciseDto(
                requiredText(node, "exercise_template_id"),
                text(node, "title"),
                superset,
                integer(node, "rest_seconds"),
                notes(node),
                sets);
    }

    private static List<String> notes(JsonNode exercise) {
        List<String> notes = new ArrayList<>();
        for (JsonNode pinned : exercise.path("pinned_notes")) {
            String content = text(pinned, "content");
            if (content != null && !content.isBlank()) {
                notes.add(content);
            }
        }
        String single = text(exercise, "notes");
        if (notes.isEmpty() && single != null && !single.isBlank()) {
            notes.add(single);
        }
        return notes;
    }

    private static Instant updatedAt(JsonNode node) {
        String text = requiredText(node, "updated_at");
        try {
            return Instant.parse(text);
        } catch (DateTimeParseException e) {
            throw new HevyApiException("Stored routine has an unreadable update time: " + text, e);
        }
    }

    private static JsonNode parse(String json) {
        try {
            return JSON.readTree(json);
        } catch (JacksonException e) {
            throw new HevyApiException("Stored routine is not readable JSON", e);
        }
    }

    private static String requiredText(JsonNode node, String field) {
        String value = text(node, field);
        if (value == null) {
            throw new HevyApiException("Stored routine lacks field: " + field);
        }
        return value;
    }

    private static String text(JsonNode node, String field) {
        JsonNode value = node.path(field);
        return value.isString() ? value.asString() : null;
    }

    private static Integer integer(JsonNode node, String field) {
        JsonNode value = node.path(field);
        return value.isNumber() ? value.asInt() : null;
    }

    private static Double number(JsonNode node, String field) {
        JsonNode value = node.path(field);
        return value.isNumber() ? value.asDouble() : null;
    }
}
