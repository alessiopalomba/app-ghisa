package io.github.alessiopalomba.ghisa.service.coach.parser;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import io.github.alessiopalomba.ghisa.model.dto.onboarding.StepAdviceDto;
import io.github.alessiopalomba.ghisa.model.onboarding.InterviewStep;
import io.github.alessiopalomba.ghisa.service.coach.CoachPromptService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class StepAdviceParserTests {

    /** The fixed cases of safe motivation: each rule must stay in the instructions Claude gets. */
    @ParameterizedTest
    @ValueSource(
            strings = {
                "senza colpe né giudizi",
                "una seduta saltata non è un fallimento",
                "Non dare obiettivi di dieta o di peso",
                "di dolore",
                "rapporto difficile con il cibo",
                "umore basso",
                "medico o un professionista",
                "non fare diagnosi"
            })
    void theInstructionsKeepTheSafetyRules(String rule) {
        assertThat(CoachPromptService.SYSTEM_PROMPT).contains(rule).doesNotContain("\n");
    }

    @Test
    void neverSuggestsWeightLossAndKeepsOnlyWhatTheScreenOffers() {
        StepAdviceDto advice = StepAdviceParser.parse(
                InterviewStep.GOAL,
                "{\"answer\": \"Ok.\", \"suggestion\": {\"goals\": [\"Perdere grasso\", \"Più forza\"], \"minutes\": 45}}",
                0);

        assertThat(advice.suggestion().goals()).containsExactly("Più forza");
        assertThat(advice.suggestion().minutes()).isNull();
    }

    @Test
    void readsTimeAndMinutesAndDropsWhatIsOutOfRange() {
        String json = "{\"answer\": \"Ok.\", \"suggestion\": {\"time\": \"18:30\", \"minutes\": 45}}";

        assertThat(StepAdviceParser.parse(InterviewStep.DAYS, json, 0)
                        .suggestion()
                        .time())
                .isEqualTo("18:30");
        assertThat(StepAdviceParser.parse(InterviewStep.SESSION, json, 0)
                        .suggestion()
                        .minutes())
                .isEqualTo(45);
        assertThat(StepAdviceParser.parse(InterviewStep.ACHE, json, 0).suggestion())
                .isNull();
        assertThat(StepAdviceParser.parse(
                                InterviewStep.SESSION, "{\"answer\": \"Ok.\", \"suggestion\": {\"minutes\": 500}}", 0)
                        .suggestion())
                .isNull();
    }

    @Test
    void refusesAnAnswerWithoutText() {
        assertThatThrownBy(() -> StepAdviceParser.parse(InterviewStep.GOAL, "{\"answer\": \" \"}", 0))
                .isInstanceOf(ClaudeUnavailableException.class);
    }
}
