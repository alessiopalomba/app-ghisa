package io.github.alessiopalomba.ghisa.controller.hevy;

import io.github.alessiopalomba.ghisa.exception.HevyApiException;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.history.SetDto;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.BodyMeasurementDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineFolderDto;
import io.github.alessiopalomba.ghisa.model.history.WorkoutSource;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Reads the original Hevy JSON we stored (one object per call) into our own DTOs, for the metrics. Like
 * {@link HevyResponseMapper}, it is where Hevy's field names are known. Optional fields that are missing give
 * {@code null}; what a record cannot do without (ids, start time, date) is an error.
 * <p>
 * Public only because Java cannot share package-private classes with the parent package: use it only from
 * {@code HevyStoredDataReader} ({@code LayerDependencyTests} checks it).
 */
public class HevyStoredJsonMapper {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final Set<String> NOT_MEASUREMENTS = Set.of("id", "date", "created_at");

    public WorkoutDetailsDto workout(String json) {
        JsonNode node = parse(json);
        List<SetDto> sets = new ArrayList<>();
        for (JsonNode exercise : node.path("exercises")) {
            for (JsonNode set : exercise.path("sets")) {
                sets.add(new SetDto(
                        exercise.path("index").asInt(0),
                        text(exercise, "exercise_template_id"),
                        text(exercise, "title"),
                        set.path("index").asInt(0),
                        requiredText(set, "type"),
                        number(set, "weight_kg"),
                        integer(set, "reps"),
                        integer(set, "duration_seconds"),
                        number(set, "distance_meters"),
                        number(set, "rpe"),
                        null));
            }
        }
        return new WorkoutDetailsDto(
                requiredText(node, "id"),
                text(node, "title"),
                text(node, "routine_id"),
                instant(requiredText(node, "start_time")),
                instantOrNull(node, "end_time"),
                sets,
                WorkoutSource.HEVY);
    }

    public RoutineDetailsDto routine(String json) {
        JsonNode node = parse(json);
        List<RoutineExerciseDto> exercises = new ArrayList<>();
        for (JsonNode exercise : node.path("exercises")) {
            exercises.add(new RoutineExerciseDto(
                    exercise.path("index").asInt(0),
                    text(exercise, "exercise_template_id"),
                    text(exercise, "title"),
                    integer(exercise, "rest_seconds"),
                    text(exercise, "notes"),
                    exercise.path("sets").size()));
        }
        JsonNode folder = node.path("folder_id");
        return new RoutineDetailsDto(
                requiredText(node, "id"),
                text(node, "title"),
                folder.canConvertToLong() ? folder.asLong() : null,
                exercises);
    }

    public RoutineFolderDto routineFolder(String json) {
        JsonNode node = parse(json);
        JsonNode index = node.path("index");
        return new RoutineFolderDto(
                node.path("id").asLong(), text(node, "title"), index.canConvertToInt() ? index.asInt() : null);
    }

    public ExerciseTemplateDto exerciseTemplate(String json) {
        JsonNode node = parse(json);
        List<String> secondary = new ArrayList<>();
        for (JsonNode muscle : node.path("secondary_muscle_groups")) {
            if (muscle.isString()) {
                secondary.add(muscle.asString());
            }
        }
        boolean custom = node.path("is_custom").asBoolean(false);
        return new ExerciseTemplateDto(
                requiredText(node, "id"),
                text(node, "title"),
                text(node, "type"),
                text(node, "primary_muscle_group"),
                secondary,
                text(node, "equipment"),
                custom,
                custom,
                List.of());
    }

    /** Every numeric field of the day (weight_kg, waist, left_bicep_cm...) goes into the map. */
    public BodyMeasurementDto bodyMeasurement(String json) {
        JsonNode node = parse(json);
        Map<String, Double> values = new LinkedHashMap<>();
        node.properties().forEach(field -> {
            if (!NOT_MEASUREMENTS.contains(field.getKey()) && field.getValue().isNumber()) {
                values.put(field.getKey(), field.getValue().asDouble());
            }
        });
        try {
            return new BodyMeasurementDto(LocalDate.parse(requiredText(node, "date")), values);
        } catch (DateTimeParseException e) {
            throw new HevyApiException("Stored measurement has an unreadable date", e);
        }
    }

    private static JsonNode parse(String json) {
        try {
            return JSON.readTree(json);
        } catch (JacksonException e) {
            throw new HevyApiException("Stored Hevy JSON is unreadable", e);
        }
    }

    private static String text(JsonNode node, String field) {
        JsonNode value = node.path(field);
        return value.isString() ? value.asString() : null;
    }

    private static String requiredText(JsonNode node, String field) {
        String value = text(node, field);
        if (value == null) {
            throw new HevyApiException("Stored Hevy JSON lacks field: " + field);
        }
        return value;
    }

    private static Double number(JsonNode node, String field) {
        JsonNode value = node.path(field);
        return value.isNumber() ? value.asDouble() : null;
    }

    private static Integer integer(JsonNode node, String field) {
        JsonNode value = node.path(field);
        return value.isNumber() ? value.asInt() : null;
    }

    private static Instant instantOrNull(JsonNode node, String field) {
        String value = text(node, field);
        return value == null ? null : instant(value);
    }

    private static Instant instant(String text) {
        try {
            return Instant.parse(text);
        } catch (DateTimeParseException e) {
            throw new HevyApiException("Stored Hevy JSON has an unreadable timestamp: " + text, e);
        }
    }
}
