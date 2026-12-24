package io.github.alessiopalomba.ghisa.controller.hevy;

import io.github.alessiopalomba.ghisa.model.dto.RoutineEditExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineEditSetDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineUpdateRequestDto;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * Builds the body of Hevy's routine update ({@code PUT /v1/routines/{id}}) from the user's new version. Like the
 * other mappers of this package it is where Hevy's field names are known.
 * <p>
 * The update replaces the whole routine, so every field we know is sent, and the folder the routine is in (so an edit
 * does not take it out of its folder; the spec lists {@code folder_id} for the update, not yet checked on a real routine
 * in a folder). The routine's {@code notes} are left out: reading a routine does not return them (ADR 0018, to verify).
 * <p>
 * Public only because Java cannot share package-private classes with the parent package: use it only from
 * {@code HevyApiController} ({@code LayerDependencyTests} checks it).
 */
public class HevyRoutineJsonWriter {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    /**
     * Without a rep range, an update sends an object with empty ends (Hevy's schema for the update makes the ends
     * nullable, and its server refuses a null range there: "Expected object, received null", seen on a test routine).
     */
    public String updateBody(RoutineUpdateRequestDto request, Long folderId) {
        return body(request, true, folderId);
    }

    /** A creation takes no range as {@code null}, which Hevy accepted on a test routine. */
    public String createBody(RoutineUpdateRequestDto request) {
        return body(request, false, null);
    }

    /** A creation into a folder of the user's (its id comes from Hevy when the folder is created). */
    public String createBody(RoutineUpdateRequestDto request, long folderId) {
        return body(request, false, folderId);
    }

    /** The body that creates a routine folder. */
    public String folderBody(String title) {
        ObjectNode folder = JSON.createObjectNode();
        folder.put("title", title);
        ObjectNode root = JSON.createObjectNode();
        root.set("routine_folder", folder);
        return root.toString();
    }

    private static String body(RoutineUpdateRequestDto request, boolean update, Long folderId) {
        ObjectNode routine = JSON.createObjectNode();
        routine.put("title", request.title());
        if (folderId != null) {
            routine.put("folder_id", folderId);
        }
        ArrayNode exercises = routine.putArray("exercises");
        request.exercises().forEach(exercise -> exercises.add(exercise(exercise, update)));
        ObjectNode root = JSON.createObjectNode();
        root.set("routine", routine);
        return root.toString();
    }

    private static ObjectNode exercise(RoutineEditExerciseDto exercise, boolean update) {
        ObjectNode node = JSON.createObjectNode();
        node.put("exercise_template_id", exercise.templateId());
        node.put("superset_id", exercise.supersetId());
        node.put("rest_seconds", exercise.restSeconds());
        ArrayNode notes = node.putArray("pinned_notes");
        exercise.notes().forEach(text -> notes.addObject().put("content", text));
        ArrayNode sets = node.putArray("sets");
        exercise.sets().forEach(set -> sets.add(set(set, update)));
        return node;
    }

    private static ObjectNode set(RoutineEditSetDto set, boolean update) {
        ObjectNode node = JSON.createObjectNode();
        node.put("type", set.type());
        node.put("weight_kg", set.weightKg());
        node.put("reps", set.reps());
        node.put("distance_meters", set.distanceMeters());
        node.put("duration_seconds", set.durationSeconds());
        node.put("custom_metric", set.customMetric());
        if (set.repRangeStart() == null && set.repRangeEnd() == null && !update) {
            node.putNull("rep_range");
        } else {
            ObjectNode range = node.putObject("rep_range");
            range.put("start", set.repRangeStart());
            range.put("end", set.repRangeEnd());
        }
        return node;
    }
}
