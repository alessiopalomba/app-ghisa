package io.github.alessiopalomba.ghisa.service.coach.parser;

import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineProposalDto;
import java.util.Map;
import tools.jackson.databind.JsonNode;

/** Turns Claude's answer into a draft routine (ADR 0019): nothing Claude writes is trusted as is. */
public final class RoutineProposalParser {

    static final int MAX_TITLE = 120;
    static final int MAX_TEXT = 600;

    private RoutineProposalParser() {}

    /** @param templates every template we know, by lower-case title */
    public static RoutineProposalDto parse(String answer, Map<String, ExerciseTemplateDto> templates, double costUsd) {
        JsonNode root = ClaudeJson.object(answer);
        String title = root.path("title").asString("").strip();
        JsonNode list = root.path("exercises");
        if (title.isEmpty() || !list.isArray()) {
            throw new ClaudeUnavailableException("Il coach ha dato una risposta incompleta: riprova.");
        }
        ProposalExercises.Parsed parsed = ProposalExercises.parse(list, templates);
        if (parsed.exercises().isEmpty()) {
            throw new ClaudeUnavailableException(
                    "Il coach non ha proposto esercizi che conosco: riprova o chiedi in modo diverso.");
        }
        return new RoutineProposalDto(
                ClaudeJson.cut(title, MAX_TITLE),
                ClaudeJson.cut(root.path("rationale").asString("").strip(), MAX_TEXT),
                parsed.exercises(),
                parsed.unmatched(),
                costUsd);
    }
}
