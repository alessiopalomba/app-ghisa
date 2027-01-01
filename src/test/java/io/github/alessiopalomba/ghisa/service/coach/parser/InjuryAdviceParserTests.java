package io.github.alessiopalomba.ghisa.service.coach.parser;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryAdviceDto;
import org.junit.jupiter.api.Test;

class InjuryAdviceParserTests {

    private static final String VALID = """
            {"estimatedDays": 14, "rationale": "Di solito 1-3 settimane.", "canResume": "CAREFULLY",
             "returnPlan": ["Cammina", "Corsa leggera"], "avoid": ["Stacchi"], "warnings": ["Dolore forte"]}
            """;

    @Test
    void readsAValidAnswerAndAddsOurOwnDisclaimerAndTheCost() {
        InjuryAdviceDto advice = InjuryAdviceParser.parse(VALID, 0.12);

        assertThat(advice.estimatedDays()).isEqualTo(14);
        assertThat(advice.rationale()).isEqualTo("Di solito 1-3 settimane.");
        assertThat(advice.canResume()).isEqualTo("CAREFULLY");
        assertThat(advice.returnPlan()).containsExactly("Cammina", "Corsa leggera");
        assertThat(advice.avoid()).containsExactly("Stacchi");
        assertThat(advice.warnings()).containsExactly("Dolore forte");
        assertThat(advice.disclaimer())
                .isEqualTo(InjuryAdviceParser.DISCLAIMER)
                .contains("Non è una valutazione medica");
        assertThat(advice.costUsd()).isEqualTo(0.12);
    }

    @Test
    void findsTheJsonInsideAFenceOrSurroundingText() {
        assertThat(InjuryAdviceParser.parse("Ecco:\n```json\n" + VALID + "\n```\nCiao", 0)
                        .estimatedDays())
                .isEqualTo(14);
    }

    @Test
    void anUnknownEstimateIsNullNotZero() {
        String answer = "{\"estimatedDays\": null, \"rationale\": \"x\", \"canResume\": \"NOT_YET\"}";

        InjuryAdviceDto advice = InjuryAdviceParser.parse(answer, 0);

        assertThat(advice.estimatedDays()).isNull();
        assertThat(advice.returnPlan()).isEmpty();
        assertThat(InjuryAdviceParser.parse("{\"rationale\": \"x\", \"canResume\": \"YES\"}", 0)
                        .estimatedDays())
                .isNull();
    }

    @Test
    void refusesDaysOutsideOneToSevenHundredThirtyAndNotNumbers() {
        for (String days : new String[] {"0", "-3", "731", "\"7\"", "7.5"}) {
            assertThatThrownBy(() -> InjuryAdviceParser.parse(
                            "{\"estimatedDays\": " + days + ", \"rationale\": \"x\", \"canResume\": \"YES\"}", 0))
                    .as(days)
                    .isInstanceOf(ClaudeUnavailableException.class);
        }
        assertThat(InjuryAdviceParser.parse("{\"estimatedDays\": 1, \"rationale\": \"x\", \"canResume\": \"YES\"}", 0)
                        .estimatedDays())
                .isEqualTo(1);
        assertThat(InjuryAdviceParser.parse("{\"estimatedDays\": 730, \"rationale\": \"x\", \"canResume\": \"YES\"}", 0)
                        .estimatedDays())
                .isEqualTo(730);
    }

    @Test
    void refusesAnUnknownCanResumeAnEmptyRationaleAndNonJson() {
        assertThatThrownBy(() -> InjuryAdviceParser.parse("{\"rationale\": \"x\", \"canResume\": \"maybe\"}", 0))
                .isInstanceOf(ClaudeUnavailableException.class);
        assertThatThrownBy(() -> InjuryAdviceParser.parse("{\"rationale\": \"  \", \"canResume\": \"YES\"}", 0))
                .isInstanceOf(ClaudeUnavailableException.class);
        assertThatThrownBy(() -> InjuryAdviceParser.parse("{\"canResume\": \"YES\"}", 0))
                .isInstanceOf(ClaudeUnavailableException.class);
        assertThatThrownBy(() -> InjuryAdviceParser.parse("solo testo", 0))
                .isInstanceOf(ClaudeUnavailableException.class);
        assertThatThrownBy(() -> InjuryAdviceParser.parse("{ rotto", 0)).isInstanceOf(ClaudeUnavailableException.class);
        assertThatThrownBy(() -> InjuryAdviceParser.parse("} {", 0)).isInstanceOf(ClaudeUnavailableException.class);
    }

    @Test
    void capsTheListsAndTheTextAndSkipsWhatIsNotAString() {
        String many = "[\"a\",\"b\",\"c\",\"d\",\"e\",\"f\",\"g\",\"h\",\"i\",\"j\"]";
        String answer = "{\"rationale\": \"" + "r".repeat(700) + "\", \"canResume\": \"YES\", \"returnPlan\": " + many
                + ", \"avoid\": [1, \"\", \"  \", \"ok\", {\"x\": 1}], \"warnings\": \"not a list\"}";

        InjuryAdviceDto advice = InjuryAdviceParser.parse(answer, 0);

        assertThat(advice.rationale()).hasSize(InjuryAdviceParser.MAX_TEXT);
        assertThat(advice.returnPlan()).hasSize(InjuryAdviceParser.MAX_ITEMS);
        assertThat(advice.avoid()).containsExactly("ok");
        assertThat(advice.warnings()).isEmpty();
    }
}
