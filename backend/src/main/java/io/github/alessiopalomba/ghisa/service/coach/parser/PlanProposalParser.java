package io.github.alessiopalomba.ghisa.service.coach.parser;

import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import io.github.alessiopalomba.ghisa.model.dto.plan.PhaseInputDto;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanProposalDto;
import io.github.alessiopalomba.ghisa.model.plan.PhaseKind;
import io.github.alessiopalomba.ghisa.service.plan.PlanService;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import tools.jackson.databind.JsonNode;

/** Turns Claude's answer into a draft plan: every field is checked, nothing Claude writes is trusted as is (ADR 0020). */
public final class PlanProposalParser {

    static final int DEFAULT_WEEKS = 4;
    private static final int MAX_NAME = 80;
    private static final int MAX_NOTES = 300;

    private PlanProposalParser() {}

    public static PlanProposalDto parse(String answer, double costUsd) {
        JsonNode root = ClaudeJson.object(answer);
        String title = root.path("title").asString("").strip();
        if (title.isEmpty() || !root.path("phases").isArray()) {
            throw new ClaudeUnavailableException("Il coach ha dato una risposta incompleta: riprova.");
        }
        List<PhaseInputDto> phases = new ArrayList<>();
        int total = 0;
        for (JsonNode node : root.path("phases")) {
            JsonNode weeksNode = node.path("weeks");
            int weeks = weeksNode.isInt() && weeksNode.asInt() >= 1 && weeksNode.asInt() <= PlanService.MAX_PHASE_WEEKS
                    ? weeksNode.asInt()
                    : DEFAULT_WEEKS;
            String name = node.path("name").asString("").strip();
            if (phases.size() >= PlanService.MAX_PHASES || total + weeks > PlanService.MAX_TOTAL_WEEKS) {
                break;
            }
            if (!name.isEmpty()) {
                phases.add(new PhaseInputDto(
                        kind(node.path("kind").asString("")),
                        ClaudeJson.cut(name, MAX_NAME),
                        weeks,
                        ClaudeJson.cut(node.path("notes").asString("").strip(), MAX_NOTES)));
                total += weeks;
            }
        }
        if (phases.isEmpty()) {
            throw new ClaudeUnavailableException("Il coach non ha proposto fasi utilizzabili: riprova.");
        }
        return new PlanProposalDto(
                ClaudeJson.cut(title, RoutineProposalParser.MAX_TITLE),
                ClaudeJson.cut(root.path("rationale").asString("").strip(), RoutineProposalParser.MAX_TEXT),
                phases,
                costUsd);
    }

    private static PhaseKind kind(String text) {
        try {
            return PhaseKind.valueOf(text.strip().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return PhaseKind.OTHER;
        }
    }
}
