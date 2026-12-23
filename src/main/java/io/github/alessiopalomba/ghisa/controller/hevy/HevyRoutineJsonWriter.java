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
 * The update replaces the whole routine, so every field we know is sent. {@code folder_id} and the routine's
 * {@code notes} are left out: reading a routine does not return the notes (ADR 0018, to verify on a test routine).
 * <p>
 * Public only because Java cannot share package-private classes with the parent package: use it only from
 * {@code HevyApiController} ({@code LayerDependencyTests} checks it).
 */
public class HevyRoutineJsonWriter {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    public String updateBody(RoutineUpdateRequestDto request) {
        ObjectNode routine = JSON.createObjectNode();
        routine.put("title", request.title());
        ArrayNode exercises = routine.putArray("exercises");
        request.exercises().forEach(exercise -> exercises.add(exercise(exercise)));
        ObjectNode root = JSON.createObjectNode();
        root.set("routine", routine);
        return root.toString();
    }

    private static ObjectNode exercise(RoutineEditExerciseDto exercise) {
        ObjectNode node = JSON.createObjectNode();
        node.put("exercise_template_id", exercise.templateId());
        node.put("superset_id", exercise.supersetId());
        node.put("rest_seconds", exercise.restSeconds());
        ArrayNode notes = node.putArray("pinned_notes");
        exercise.notes().forEach(text -> notes.addObject().put("content", text));
        ArrayNode sets = node.putArray("sets");
        exercise.sets().forEach(set -> sets.add(set(set)));
        return node;
    }

    private static ObjectNode set(RoutineEditSetDto set) {
        ObjectNode node = JSON.createObjectNode();
        node.put("type", set.type());
        node.put("weight_kg", set.weightKg());
        node.put("reps", set.reps());
        node.put("distance_meters", set.distanceMeters());
        node.put("duration_seconds", set.durationSeconds());
        node.put("custom_metric", set.customMetric());
        if (set.repRangeStart() == null && set.repRangeEnd() == null) {
            node.putNull("rep_range");
        } else {
            ObjectNode range = node.putObject("rep_range");
            range.put("start", set.repRangeStart());
            range.put("end", set.repRangeEnd());
        }
        return node;
    }
}
