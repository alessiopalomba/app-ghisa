package io.github.alessiopalomba.ghisa.service.coach.parser;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.ProgramDayDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.ProgramProposalDto;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ProgramProposalParserTests {

    private static final Map<String, ExerciseTemplateDto> TEMPLATES = Map.of(
            "squat (barbell)",
                    new ExerciseTemplateDto(
                            "t-squat",
                            "Squat (Barbell)",
                            "weight_reps",
                            "quadriceps",
                            List.of(),
                            "barbell",
                            false,
                            false,
                            List.of()),
            "plank",
                    new ExerciseTemplateDto(
                            "t-plank", "Plank", "duration", "abdominals", List.of(), "none", false, false, List.of()));

    private static ProgramProposalDto parse(String answer) {
        return ProgramProposalParser.parse(answer, TEMPLATES, 0.09);
    }

    private static String program(String days) {
        return "{\"title\": \"Programma\", \"rationale\": \"Tre giorni.\", \"days\": " + days + "}";
    }

    @Test
    void readsOneDraftRoutinePerDayAndKeepsUnmatchedNamesPerDay() {
        ProgramProposalDto proposal = parse("Ecco: "
                + program(
                        "[{\"name\": \"Gambe\", \"exercises\": [{\"name\": \"squat (barbell)\"}, {\"name\": \"Hack Squat\"}]},"
                                + " {\"name\": \" \", \"exercises\": [{\"name\": \"Plank\"}]}]"));

        assertThat(proposal.title()).isEqualTo("Programma");
        assertThat(proposal.rationale()).isEqualTo("Tre giorni.");
        assertThat(proposal.costUsd()).isEqualTo(0.09);
        assertThat(proposal.days()).extracting(ProgramDayDto::name).containsExactly("Gambe", "Giorno 2");
        assertThat(proposal.days().getFirst().exercises())
                .singleElement()
                .satisfies(e -> assertThat(e.templateId()).isEqualTo("t-squat"));
        assertThat(proposal.days().getFirst().unmatched()).containsExactly("Hack Squat");
        assertThat(proposal.days().get(1).unmatched()).isEmpty();
    }

    @Test
    void aDayWithNoKnownExerciseIsDroppedAndTheNumberingFollowsTheKeptDays() {
        ProgramProposalDto proposal = parse(
                program(
                        "[{\"name\": \"A\", \"exercises\": [{\"name\": \"Hack Squat\"}]}, {\"exercises\": [{\"name\": \"Plank\"}]}]"));

        assertThat(proposal.days()).extracting(ProgramDayDto::name).containsExactly("Giorno 1");
    }

    @Test
    void atMostSevenDaysAreKept() {
        String day = "{\"name\": \"D\", \"exercises\": [{\"name\": \"Plank\"}]}";
        ProgramProposalDto proposal =
                parse(program("[" + String.join(",", java.util.Collections.nCopies(9, day)) + "]"));

        assertThat(proposal.days()).hasSize(ProgramProposalParser.MAX_DAYS);
    }

    @Test
    void longTextsAreCut() {
        ProgramProposalDto proposal = parse("{\"title\": \"" + "t".repeat(300) + "\", \"rationale\": \""
                + "r".repeat(900) + "\", \"days\": [{\"name\": \"" + "n".repeat(200)
                + "\", \"exercises\": [{\"name\": \"Plank\"}]}]}");

        assertThat(proposal.title()).hasSize(RoutineProposalParser.MAX_TITLE);
        assertThat(proposal.rationale()).hasSize(RoutineProposalParser.MAX_TEXT);
        assertThat(proposal.days().getFirst().name()).hasSize(80);
    }

    @Test
    void anAnswerMissingTheTitleOrTheDaysIsRefused() {
        assertThatThrownBy(() -> parse("{\"days\": []}"))
                .isInstanceOf(ClaudeUnavailableException.class)
                .hasMessageContaining("incompleta");
        assertThatThrownBy(() -> parse("{\"title\": \"A\"}"))
                .isInstanceOf(ClaudeUnavailableException.class)
                .hasMessageContaining("incompleta");
        assertThatThrownBy(() -> parse("{\"title\": \"A\", \"days\": {}}"))
                .isInstanceOf(ClaudeUnavailableException.class);
    }

    @Test
    void anAnswerWithNoDayOfKnownExercisesIsRefused() {
        assertThatThrownBy(() -> parse(program("[{\"name\": \"A\", \"exercises\": [{\"name\": \"Hack Squat\"}]}]")))
                .isInstanceOf(ClaudeUnavailableException.class)
                .hasMessageContaining("esercizi che conosco");
    }
}
