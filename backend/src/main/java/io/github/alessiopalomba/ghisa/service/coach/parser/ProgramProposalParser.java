package io.github.alessiopalomba.ghisa.service.coach.parser;

import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.ProgramDayDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.ProgramProposalDto;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import tools.jackson.databind.JsonNode;

/** Turns Claude's answer into a draft program, one draft routine per training day (ADR 0020). */
public final class ProgramProposalParser {

    static final int MAX_DAYS = 7;
    private static final int MAX_NAME = 80;

    private ProgramProposalParser() {}

    /** @param templates every template we know, by lower-case title */
    public static ProgramProposalDto parse(String answer, Map<String, ExerciseTemplateDto> templates, double costUsd) {
        JsonNode root = ClaudeJson.object(answer);
        String title = root.path("title").asString("").strip();
        if (title.isEmpty() || !root.path("days").isArray()) {
            throw new ClaudeUnavailableException("Il coach ha dato una risposta incompleta: riprova.");
        }
        List<ProgramDayDto> days = new ArrayList<>();
        for (JsonNode day : root.path("days")) {
            if (days.size() >= MAX_DAYS) {
                break;
            }
            ProposalExercises.Parsed parsed = ProposalExercises.parse(day.path("exercises"), templates);
            if (!parsed.exercises().isEmpty()) {
                String name = day.path("name").asString("").strip();
                days.add(new ProgramDayDto(
                        ClaudeJson.cut(name.isEmpty() ? "Giorno " + (days.size() + 1) : name, MAX_NAME),
                        parsed.exercises(),
                        parsed.unmatched()));
            }
        }
        if (days.isEmpty()) {
            throw new ClaudeUnavailableException(
                    "Il coach non ha proposto allenamenti con esercizi che conosco: riprova.");
        }
        return new ProgramProposalDto(
                ClaudeJson.cut(title, RoutineProposalParser.MAX_TITLE),
                ClaudeJson.cut(root.path("rationale").asString("").strip(), RoutineProposalParser.MAX_TEXT),
                days,
                costUsd);
    }
}
