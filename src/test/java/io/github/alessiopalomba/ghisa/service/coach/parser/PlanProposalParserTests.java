package io.github.alessiopalomba.ghisa.service.coach.parser;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import io.github.alessiopalomba.ghisa.model.dto.plan.PhaseInputDto;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanProposalDto;
import io.github.alessiopalomba.ghisa.model.plan.PhaseKind;
import io.github.alessiopalomba.ghisa.service.plan.PlanService;
import java.util.Collections;
import org.junit.jupiter.api.Test;

class PlanProposalParserTests {

    private static PlanProposalDto parse(String answer) {
        return PlanProposalParser.parse(answer, 0.12);
    }

    private static String plan(String phases) {
        return "{\"title\": \"Anno\", \"rationale\": \"Blocchi.\", \"phases\": " + phases + "}";
    }

    @Test
    void readsThePhasesInOrderWithTheirKind() {
        PlanProposalDto proposal = parse("Ecco: "
                + plan("[{\"kind\": \"accumulation\", \"name\": \" Volume \", \"weeks\": 6, \"notes\": \"4 serie\"},"
                        + " {\"kind\": \"DELOAD\", \"name\": \"Scarico\", \"weeks\": 1}]"));

        assertThat(proposal.title()).isEqualTo("Anno");
        assertThat(proposal.rationale()).isEqualTo("Blocchi.");
        assertThat(proposal.costUsd()).isEqualTo(0.12);
        assertThat(proposal.phases())
                .extracting(PhaseInputDto::kind)
                .containsExactly(PhaseKind.ACCUMULATION, PhaseKind.DELOAD);
        assertThat(proposal.phases()).extracting(PhaseInputDto::name).containsExactly("Volume", "Scarico");
        assertThat(proposal.phases()).extracting(PhaseInputDto::weeks).containsExactly(6, 1);
        assertThat(proposal.phases().getFirst().notes()).isEqualTo("4 serie");
    }

    @Test
    void anUnknownKindIsOtherAndAWrongLengthIsFourWeeks() {
        PlanProposalDto proposal =
                parse(plan("[{\"kind\": \"boh\", \"name\": \"A\", \"weeks\": 0}, {\"name\": \"B\", \"weeks\": 13},"
                        + " {\"name\": \"C\", \"weeks\": \"tre\"}, {\"name\": \"D\", \"weeks\": 12}]"));

        assertThat(proposal.phases()).extracting(PhaseInputDto::kind).containsOnly(PhaseKind.OTHER);
        assertThat(proposal.phases())
                .extracting(PhaseInputDto::weeks)
                .containsExactly(
                        PlanProposalParser.DEFAULT_WEEKS,
                        PlanProposalParser.DEFAULT_WEEKS,
                        PlanProposalParser.DEFAULT_WEEKS,
                        12);
    }

    @Test
    void phasesWithoutANameAreSkippedAndTheListStopsAtTheLimits() {
        String phase = "{\"name\": \"A\", \"weeks\": 5}";
        PlanProposalDto many = parse(
                plan("[{\"name\": \" \", \"weeks\": 4}, " + String.join(",", Collections.nCopies(20, phase)) + "]"));

        assertThat(many.phases()).hasSize(PlanService.MAX_PHASES);
        assertThat(parse(plan("[" + String.join(",", Collections.nCopies(9, "{\"name\": \"A\", \"weeks\": 8}")) + "]"))
                        .phases())
                .as("60 weeks at most")
                .hasSize(7);
    }

    @Test
    void longTextsAreCut() {
        PlanProposalDto proposal = parse("{\"title\": \"" + "t".repeat(300) + "\", \"rationale\": \"" + "r".repeat(900)
                + "\", \"phases\": [{\"name\": \"" + "n".repeat(200) + "\", \"weeks\": 4, \"notes\": \""
                + "x".repeat(500) + "\"}]}");

        assertThat(proposal.title()).hasSize(RoutineProposalParser.MAX_TITLE);
        assertThat(proposal.rationale()).hasSize(RoutineProposalParser.MAX_TEXT);
        assertThat(proposal.phases().getFirst().name()).hasSize(80);
        assertThat(proposal.phases().getFirst().notes()).hasSize(300);
    }

    @Test
    void anIncompleteAnswerIsRefused() {
        assertThatThrownBy(() -> parse("{\"phases\": []}"))
                .isInstanceOf(ClaudeUnavailableException.class)
                .hasMessageContaining("incompleta");
        assertThatThrownBy(() -> parse("{\"title\": \"A\"}"))
                .isInstanceOf(ClaudeUnavailableException.class)
                .hasMessageContaining("incompleta");
        assertThatThrownBy(() -> parse("{\"title\": \"A\", \"phases\": [{\"name\": \" \"}]}"))
                .isInstanceOf(ClaudeUnavailableException.class)
                .hasMessageContaining("fasi utilizzabili");
    }
}
