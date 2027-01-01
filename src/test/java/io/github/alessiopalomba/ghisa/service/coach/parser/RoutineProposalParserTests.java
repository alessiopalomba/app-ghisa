package io.github.alessiopalomba.ghisa.service.coach.parser;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineProposalDto;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class RoutineProposalParserTests {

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

    private static RoutineProposalDto parse(String answer) {
        return RoutineProposalParser.parse(answer, TEMPLATES, 0.07);
    }

    private static String routine(String exercises) {
        return "{\"title\": \"Rientro\", \"rationale\": \"Perché sì.\", \"exercises\": " + exercises + "}";
    }

    @Test
    void matchesNamesIgnoringCaseAndKeepsTheOnesItCannotMatchApart() {
        RoutineProposalDto proposal = parse("Ecco: "
                + routine(
                        "[{\"name\": \" SQUAT (barbell) \"}, {\"name\": \"Hack Squat\"}, {\"name\": \"\"}, {\"name\": \"Plank\"}]")
                + " ok");

        assertThat(proposal.title()).isEqualTo("Rientro");
        assertThat(proposal.rationale()).isEqualTo("Perché sì.");
        assertThat(proposal.costUsd()).isEqualTo(0.07);
        assertThat(proposal.exercises())
                .extracting(RoutineEditExerciseDto::templateId)
                .containsExactly("t-squat", "t-plank");
        assertThat(proposal.exercises().getFirst().title())
                .as("our title, not Claude's spelling")
                .isEqualTo("Squat (Barbell)");
        assertThat(proposal.unmatched()).containsExactly("Hack Squat");
    }

    @Test
    void readsRestNotesAndSets() {
        RoutineEditExerciseDto squat = parse(
                        routine(
                                "[{\"name\": \"Squat (Barbell)\", \"restSeconds\": 150, \"notes\": [\"a\", \" \", \"b\", \"c\", 5],"
                                        + " \"sets\": [{\"type\": \"warmup\", \"weightKg\": 40.5, \"reps\": 8}, {\"type\": \"drop\", \"repRangeStart\": 6, \"repRangeEnd\": 8}]}]"))
                .exercises()
                .getFirst();

        assertThat(squat.restSeconds()).isEqualTo(150);
        assertThat(squat.notes()).containsExactly("a", "b");
        assertThat(squat.supersetId()).isNull();
        assertThat(squat.sets()).hasSize(2);
        assertThat(squat.sets().get(0)).satisfies(set -> {
            assertThat(set.type()).isEqualTo("warmup");
            assertThat(set.weightKg()).isEqualTo(40.5);
            assertThat(set.reps()).isEqualTo(8);
        });
        assertThat(squat.sets().get(1)).satisfies(set -> {
            assertThat(set.type()).as("anything but warmup is normal").isEqualTo("normal");
            assertThat(set.repRangeStart()).isEqualTo(6);
            assertThat(set.repRangeEnd()).isEqualTo(8);
        });
    }

    @Test
    void valuesOutOfRangeBecomeNoValueAndDefaultsFillTheGaps() {
        RoutineEditExerciseDto squat = parse(
                        routine(
                                "[{\"name\": \"Squat (Barbell)\", \"restSeconds\": 9999, \"sets\": [{\"weightKg\": 5000, \"reps\": -1},"
                                        + " {\"weightKg\": -2, \"reps\": 1.5, \"repRangeStart\": 9, \"repRangeEnd\": 5}, {\"repRangeStart\": 5}, {\"weightKg\": \"heavy\", \"reps\": 1001}]}]"))
                .exercises()
                .getFirst();

        assertThat(squat.restSeconds()).isEqualTo(ProposalExercises.DEFAULT_REST);
        assertThat(squat.sets()).hasSize(4).allSatisfy(set -> {
            assertThat(set.weightKg()).isNull();
            assertThat(set.reps()).isNull();
            assertThat(set.repRangeStart()).isNull();
            assertThat(set.repRangeEnd()).isNull();
        });
        assertThat(parse(routine("[{\"name\": \"Plank\"}]"))
                        .exercises()
                        .getFirst()
                        .sets())
                .hasSize(ProposalExercises.DEFAULT_SETS);
        assertThat(parse(routine("[{\"name\": \"Plank\", \"sets\": []}]"))
                        .exercises()
                        .getFirst()
                        .sets())
                .hasSize(ProposalExercises.DEFAULT_SETS);
        assertThat(parse(routine("[{\"name\": \"Plank\", \"restSeconds\": 0}]"))
                        .exercises()
                        .getFirst()
                        .restSeconds())
                .isZero();
        assertThat(parse(routine("[{\"name\": \"Plank\", \"restSeconds\": 600}]"))
                        .exercises()
                        .getFirst()
                        .restSeconds())
                .isEqualTo(600);
        assertThat(parse(routine("[{\"name\": \"Plank\", \"sets\": [{\"weightKg\": 1000, \"reps\": 1000}]}]"))
                        .exercises()
                        .getFirst()
                        .sets()
                        .getFirst())
                .satisfies(set -> {
                    assertThat(set.weightKg()).isEqualTo(1000.0);
                    assertThat(set.reps()).isEqualTo(1000);
                });
    }

    @Test
    void capsTheNumberOfExercisesSetsAndTextLengths() {
        StringBuilder many = new StringBuilder("[");
        for (int i = 0; i < 20; i++) {
            many.append(i == 0 ? "" : ",").append("{\"name\": \"Plank\"}");
        }
        assertThat(parse(routine(many + "]")).exercises()).hasSize(ProposalExercises.MAX_EXERCISES);
        StringBuilder sets = new StringBuilder("[");
        for (int i = 0; i < 20; i++) {
            sets.append(i == 0 ? "" : ",").append("{\"reps\": 5}");
        }
        assertThat(parse(routine("[{\"name\": \"Plank\", \"sets\": " + sets + "]}]"))
                        .exercises()
                        .getFirst()
                        .sets())
                .hasSize(ProposalExercises.MAX_SETS);
        StringBuilder names = new StringBuilder("[{\"name\": \"Plank\"}");
        for (int i = 0; i < 14; i++) {
            names.append(",{\"name\": \"Unknown ").append(i).append("\"}");
        }
        RoutineProposalDto crowded = parse(routine(names + "]"));
        assertThat(crowded.exercises().size() + crowded.unmatched().size()).isEqualTo(ProposalExercises.MAX_EXERCISES);

        String longText = "x".repeat(700);
        RoutineProposalDto proposal = parse("{\"title\": \"" + "t".repeat(200) + "\", \"rationale\": \"" + longText
                + "\", \"exercises\": [{\"name\": \"Plank\"," + " \"notes\": [\"" + longText + "\"]}, {\"name\": \""
                + "n".repeat(150) + "\"}]}");
        assertThat(proposal.title()).hasSize(120);
        assertThat(proposal.rationale()).hasSize(600);
        assertThat(proposal.exercises().getFirst().notes().getFirst()).hasSize(300);
        assertThat(proposal.unmatched().getFirst()).hasSize(100);
    }

    @Test
    void anIncompleteOrUnreadableAnswerIsAClaudeProblemNotACrash() {
        assertThatThrownBy(() -> parse("niente json"))
                .isInstanceOf(ClaudeUnavailableException.class)
                .hasMessageContaining("formato");
        assertThatThrownBy(() -> parse("{ rotto")).isInstanceOf(ClaudeUnavailableException.class);
        assertThatThrownBy(() -> parse("{\"rationale\": \"x\", \"exercises\": []}"))
                .isInstanceOf(ClaudeUnavailableException.class)
                .hasMessageContaining("incompleta");
        assertThatThrownBy(() -> parse("{\"title\": \"  \", \"exercises\": []}"))
                .isInstanceOf(ClaudeUnavailableException.class);
        assertThatThrownBy(() -> parse("{\"title\": \"A\", \"exercises\": \"no\"}"))
                .isInstanceOf(ClaudeUnavailableException.class);
        assertThatThrownBy(() -> parse(routine("[{\"name\": \"Hack Squat\"}]")))
                .isInstanceOf(ClaudeUnavailableException.class)
                .hasMessageContaining("esercizi che conosco");
        assertThatThrownBy(() -> parse(routine("[]"))).isInstanceOf(ClaudeUnavailableException.class);
    }
}
