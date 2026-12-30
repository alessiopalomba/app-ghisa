package io.github.alessiopalomba.ghisa.controller.hevy;

import io.github.alessiopalomba.ghisa.controller.hevy.HevyPageWalker.Page;
import io.github.alessiopalomba.ghisa.exception.HevyApiException;
import io.github.alessiopalomba.ghisa.model.dto.HevyResourceDto;
import io.github.alessiopalomba.ghisa.model.dto.HevyWorkoutDto;
import io.github.alessiopalomba.ghisa.model.dto.HevyWorkoutEventDto;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Function;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Turns Hevy's JSON into our DTOs and checks the fields we rely on. The only class that knows Hevy's JSON
 * field names, because Hevy may change or drop the API.
 * <p>
 * Public only because Java cannot share package-private classes with the parent package: use it only from
 * {@code HevyApiController} ({@code LayerDependencyTests} checks it).
 */
public class HevyResponseMapper {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    /** A page of {@code GET /v1/workouts}; {@code path} only goes into error messages. */
    public Page<HevyWorkoutDto> workoutsPage(String path, String body) {
        return page(path, body, "workouts", HevyResponseMapper::toWorkout);
    }

    /** A page of {@code GET /v1/workouts/events}; {@code path} only goes into error messages. */
    public Page<HevyWorkoutEventDto> workoutEventsPage(String path, String body) {
        return page(path, body, "events", HevyResponseMapper::toEvent);
    }

    /** A page of {@code GET /v1/routines}: id and update time are kept next to the original JSON. */
    public Page<HevyResourceDto> routinesPage(String path, String body) {
        return page(
                path,
                body,
                "routines",
                node -> new HevyResourceDto(
                        requiredText(node, "id"), parseInstant(requiredText(node, "updated_at")), node.toString()));
    }

    /** The answer of {@code GET} or {@code PUT /v1/routines/{id}}: {@code {"routine": {...}}}; a one-element array is accepted too. */
    public HevyResourceDto routine(String path, String body) {
        JsonNode node = required(parse(path, body), "routine");
        if (node.isArray()) {
            if (node.size() != 1) {
                throw new HevyApiException("Hevy returned " + node.size() + " routines on " + path + ", expected one");
            }
            node = node.get(0);
        }
        return new HevyResourceDto(
                requiredText(node, "id"), parseInstant(requiredText(node, "updated_at")), node.toString());
    }

    /** A page of {@code GET /v1/routine_folders}: the id is a number there; the update time may be missing. */
    public Page<HevyResourceDto> routineFoldersPage(String path, String body) {
        return page(path, body, "routine_folders", node -> folder(path, node));
    }

    /** The answer of {@code POST /v1/routine_folders}: the new folder, bare or under {@code routine_folder}. */
    public HevyResourceDto routineFolder(String path, String body) {
        JsonNode node = parse(path, body);
        return folder(path, node.has("routine_folder") ? node.get("routine_folder") : node);
    }

    private static HevyResourceDto folder(String path, JsonNode node) {
        JsonNode id = node.path("id");
        if (!id.canConvertToLong()) {
            throw new HevyApiException("Hevy answered " + path + " with a folder without a numeric id");
        }
        JsonNode updated = node.path("updated_at");
        return new HevyResourceDto(
                String.valueOf(id.asLong()),
                updated.isString() ? parseInstant(updated.asString()) : null,
                node.toString());
    }

    /** A page of {@code GET /v1/body_measurements}: the date is the key (Hevy updates a day by its date). */
    public Page<HevyResourceDto> bodyMeasurementsPage(String path, String body) {
        return page(
                path,
                body,
                "body_measurements",
                node -> new HevyResourceDto(requiredText(node, "date"), null, node.toString()));
    }

    /** A page of {@code GET /v1/exercise_templates}. */
    public Page<HevyResourceDto> exerciseTemplatesPage(String path, String body) {
        return page(
                path,
                body,
                "exercise_templates",
                node -> new HevyResourceDto(requiredText(node, "id"), null, node.toString()));
    }

    private static <T> Page<T> page(String path, String body, String itemsField, Function<JsonNode, T> toDto) {
        JsonNode root = parse(path, body);
        List<T> items = new ArrayList<>();
        for (JsonNode item : requiredArray(root, itemsField)) {
            items.add(toDto.apply(item));
        }
        return new Page<>(items, root.path("page_count").asInt(0));
    }

    private static JsonNode parse(String path, String body) {
        try {
            return JSON.readTree(body);
        } catch (JacksonException e) {
            throw new HevyApiException("Hevy returned unreadable JSON on " + path, e);
        }
    }

    private static HevyWorkoutDto toWorkout(JsonNode node) {
        return new HevyWorkoutDto(
                requiredText(node, "id"), parseInstant(requiredText(node, "updated_at")), node.toString());
    }

    private static HevyWorkoutEventDto toEvent(JsonNode node) {
        String type = requiredText(node, "type");
        return switch (type) {
            case "updated" -> new HevyWorkoutEventDto.Updated(toWorkout(required(node, "workout")));
            case "deleted" -> toDeletedEvent(node);
            default -> throw new HevyApiException("Unknown Hevy workout event type: " + type);
        };
    }

    /** {@code deleted_at} is optional in the Hevy spec. */
    private static HevyWorkoutEventDto.Deleted toDeletedEvent(JsonNode node) {
        JsonNode deletedAt = node.path("deleted_at");
        return new HevyWorkoutEventDto.Deleted(
                requiredText(node, "id"), deletedAt.isString() ? parseInstant(deletedAt.asString()) : null);
    }

    private static JsonNode required(JsonNode node, String field) {
        JsonNode value = node.path(field);
        if (value.isMissingNode() || value.isNull()) {
            throw new HevyApiException("Hevy response lacks field: " + field);
        }
        return value;
    }

    private static String requiredText(JsonNode node, String field) {
        JsonNode value = required(node, field);
        if (!value.isString()) {
            throw new HevyApiException("Hevy field is not a string: " + field);
        }
        return value.asString();
    }

    private static JsonNode requiredArray(JsonNode node, String field) {
        JsonNode value = required(node, field);
        if (!value.isArray()) {
            throw new HevyApiException("Hevy field is not an array: " + field);
        }
        return value;
    }

    private static Instant parseInstant(String text) {
        try {
            return Instant.parse(text);
        } catch (DateTimeParseException e) {
            throw new HevyApiException("Hevy returned an unreadable timestamp: " + text, e);
        }
    }
}
