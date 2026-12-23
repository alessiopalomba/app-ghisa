package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import io.github.alessiopalomba.ghisa.model.dto.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineEditExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineEditSetDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineProposalDto;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import tools.jackson.databind.JsonNode;

/**
 * Turns Claude's answer into a draft routine, checking every field: nothing Claude writes is trusted as is. Exercises
 * are matched to Hevy templates by title; a name with no match is reported, never guessed. A value out of range
 * becomes "no value" and the validator of the real save has the last word anyway.
 */
public final class RoutineProposalParser {

    static final int MAX_EXERCISES = 12;
    static final int MAX_SETS = 8;
    static final int MAX_NOTES = 2;
    static final int DEFAULT_REST = 90;
    static final int DEFAULT_SETS = 3;
    private static final int MAX_TITLE = 120;
    private static final int MAX_TEXT = 600;
    private static final int MAX_NOTE = 300;
    private static final int MAX_NAME = 100;
    private static final double MAX_NUMBER = 1000;

    private RoutineProposalParser() {
    }

    /** @param templates every template we know, by lower-case title */
    public static RoutineProposalDto parse(String answer, Map<String, ExerciseTemplateDto> templates, double costUsd) {
        JsonNode root = ClaudeJson.object(answer);
        String title = root.path("title").asString("").strip();
        JsonNode list = root.path("exercises");
        if (title.isEmpty() || !list.isArray()) {
            throw new ClaudeUnavailableException("Claude ha dato una risposta incompleta: riprova.");
        }
        List<RoutineEditExerciseDto> exercises = new ArrayList<>();
        List<String> unmatched = new ArrayList<>();
        for (JsonNode item : list) {
            if (exercises.size() + unmatched.size() >= MAX_EXERCISES) {
                break;
            }
            String name = item.path("name").asString("").strip();
            ExerciseTemplateDto template = templates.get(name.toLowerCase(Locale.ROOT));
            if (template != null) {
                exercises.add(exercise(item, template));
            } else if (!name.isEmpty()) {
                unmatched.add(ClaudeJson.cut(name, MAX_NAME));
            }
        }
        if (exercises.isEmpty()) {
            throw new ClaudeUnavailableException("Claude non ha proposto esercizi che conosco: riprova o chiedi in modo diverso.");
        }
        return new RoutineProposalDto(ClaudeJson.cut(title, MAX_TITLE), ClaudeJson.cut(root.path("rationale").asString("").strip(), MAX_TEXT),
                exercises, unmatched, costUsd);
    }

    private static RoutineEditExerciseDto exercise(JsonNode item, ExerciseTemplateDto template) {
        JsonNode rest = item.path("restSeconds");
        int restSeconds = rest.isInt() && rest.asInt() >= 0 && rest.asInt() <= 600 ? rest.asInt() : DEFAULT_REST;
        List<String> notes = new ArrayList<>();
        for (JsonNode note : item.path("notes")) {
            if (note.isString() && !note.asString().isBlank() && notes.size() < MAX_NOTES) {
                notes.add(ClaudeJson.cut(note.asString().strip(), MAX_NOTE));
            }
        }
        List<RoutineEditSetDto> sets = new ArrayList<>();
        for (JsonNode set : item.path("sets")) {
            if (sets.size() < MAX_SETS) {
                sets.add(set(set));
            }
        }
        if (sets.isEmpty()) {
            for (int i = 0; i < DEFAULT_SETS; i++) {
                sets.add(new RoutineEditSetDto("normal", null, null, null, null, null, null, null));
            }
        }
        return new RoutineEditExerciseDto(template.id(), template.title(), null, restSeconds, notes, sets);
    }

    private static RoutineEditSetDto set(JsonNode set) {
        String type = "warmup".equals(set.path("type").asString("")) ? "warmup" : "normal";
        Integer start = count(set.path("repRangeStart"));
        Integer end = count(set.path("repRangeEnd"));
        boolean rangeOk = start != null && end != null && start <= end;
        return new RoutineEditSetDto(type, weight(set.path("weightKg")), count(set.path("reps")), rangeOk ? start : null,
                rangeOk ? end : null, null, null, null);
    }

    private static Double weight(JsonNode node) {
        return node.isNumber() && node.asDouble() >= 0 && node.asDouble() <= MAX_NUMBER ? node.asDouble() : null;
    }

    private static Integer count(JsonNode node) {
        return node.isInt() && node.asInt() >= 0 && node.asInt() <= MAX_NUMBER ? node.asInt() : null;
    }
}
