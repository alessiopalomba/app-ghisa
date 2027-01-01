package io.github.alessiopalomba.ghisa.service.coach.parser;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryDto;
import io.github.alessiopalomba.ghisa.model.dto.week.RunAdviceDto;
import io.github.alessiopalomba.ghisa.model.dto.week.RunDto;
import io.github.alessiopalomba.ghisa.model.profile.InjuryKind;
import io.github.alessiopalomba.ghisa.model.profile.InjuryStatus;
import io.github.alessiopalomba.ghisa.model.week.RunKind;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** The fixed cases of the limits on a run proposed by Claude. */
class RunAdviceParserTests {

    private static final LocalDate TODAY = LocalDate.of(2026, 6, 30);

    private static RunAdviceDto parse(String fields, List<InjuryDto> injuries, RunDto... runs) {
        return RunAdviceParser.parse("{\"answer\": \"Ok.\", " + fields + "}", 0.01, injuries, List.of(runs), TODAY);
    }

    private static InjuryDto injury(InjuryStatus status) {
        return new InjuryDto(
                new UUID(0, 1),
                "ginocchio",
                InjuryKind.MUSCLE,
                null,
                null,
                status,
                List.of(),
                TODAY,
                null,
                null,
                null,
                null,
                null,
                null);
    }

    private static RunDto run(int daysAgo, Integer seconds, Double meters) {
        return new RunDto(new UUID(0, daysAgo), TODAY.minusDays(daysAgo), RunKind.EASY, seconds, meters, null, null);
    }

    @ParameterizedTest
    @CsvSource({
        "ACTIVE, INTERVALS, EASY",
        "ACTIVE, TEMPO, EASY",
        "RECOVERING, INTERVALS, EASY",
        "ACTIVE, LONG, EASY",
        "ACTIVE, intervals, EASY",
        "ACTIVE, SPRINT, EASY",
        "RESOLVED, tempo, TEMPO",
        "RESOLVED, INTERVALS, INTERVALS"
    })
    void noHardRunWhileAnInjuryIsNotResolved(InjuryStatus status, String asked, RunKind given) {
        RunAdviceDto advice = parse("\"kind\": \"" + asked + "\"", List.of(injury(status)));

        assertThat(advice.kind()).isEqualTo(given);
        assertThat(advice.answer().contains("ridotto")).isEqualTo(!asked.equalsIgnoreCase(given.name()));
    }

    @Test
    void withoutRecentRunsTheFloorsApply() {
        RunAdviceDto advice =
                parse("\"durationSeconds\": 7200, \"distanceMeters\": 21000", List.of(), run(28, 5400, 15000.0));

        assertThat(advice.durationSeconds()).isEqualTo(1800);
        assertThat(advice.distanceMeters()).isEqualTo(5000);
        assertThat(advice.answer()).contains("ridotto");
    }

    @Test
    void theLimitIsAFifthOverTheLongestRunOfTheLastFourWeeks() {
        RunDto[] runs = {run(1, 2000, 4000.0), run(27, 3000, 8000.0), run(40, 9000, 30000.0)};

        RunAdviceDto over = parse("\"durationSeconds\": 9999, \"distanceMeters\": 99999", List.of(), runs);
        RunAdviceDto under = parse("\"durationSeconds\": 1200, \"distanceMeters\": 3000", List.of(), runs);

        assertThat(over.durationSeconds()).isEqualTo(3600);
        assertThat(over.distanceMeters()).isEqualTo(9600);
        assertThat(under.durationSeconds()).isEqualTo(1200);
        assertThat(under.distanceMeters()).isEqualTo(3000);
        assertThat(under.answer()).isEqualTo("Ok.");

        // Between the floor and the limit: neither bound replaces it.
        RunAdviceDto between = parse("\"durationSeconds\": 2400, \"distanceMeters\": 7000", List.of(), runs);
        assertThat(between.durationSeconds()).isEqualTo(2400);
        assertThat(between.distanceMeters()).isEqualTo(7000);
    }

    @Test
    void restCarriesNoRun() {
        RunAdviceDto advice = parse(
                "\"rest\": true, \"kind\": \"LONG\", \"durationSeconds\": 1200, \"distanceMeters\": 3000", List.of());

        assertThat(advice.rest()).isTrue();
        assertThat(advice.kind()).isNull();
        assertThat(advice.durationSeconds()).isNull();
        assertThat(advice.distanceMeters()).isNull();
    }

    @Test
    void whatMakesNoSenseIsDropped() {
        RunAdviceDto advice = parse(
                "\"rest\": \"boh\", \"kind\": \"SPRINT\", \"durationSeconds\": \"30\", \"distanceMeters\": -5",
                List.of());

        assertThat(advice.rest()).isFalse();
        assertThat(advice.kind()).isNull();
        assertThat(advice.durationSeconds()).isNull();
        assertThat(advice.distanceMeters()).isNull();
    }

    @Test
    void withAnInjuryARunWithoutAKindIsEasy() {
        List<InjuryDto> injured = List.of(injury(InjuryStatus.ACTIVE));

        assertThat(parse("\"kind\": null, \"durationSeconds\": 1200", injured).kind())
                .isEqualTo(RunKind.EASY);
        assertThat(parse("\"durationSeconds\": 1200", injured).kind()).isEqualTo(RunKind.EASY);
    }

    @Test
    void aNumberTooBigForADoubleIsDropped() {
        String huge = "9".repeat(400);

        RunAdviceDto advice = parse("\"durationSeconds\": " + huge + ", \"distanceMeters\": " + huge, List.of());

        assertThat(advice.durationSeconds()).isNull();
        assertThat(advice.distanceMeters()).isNull();
    }

    @Test
    void theNoteDoesNotSayTheFormWasFilled() {
        assertThat(parse("\"durationSeconds\": 7200", List.of()).answer())
                .contains("ridotto")
                .doesNotContain("modulo");
    }

    @Test
    void anAnswerWithoutTextOrJsonIsRefused() {
        assertThatThrownBy(() -> RunAdviceParser.parse("{\"rest\": true}", 0, List.of(), List.of(), TODAY))
                .isInstanceOf(ClaudeUnavailableException.class);
        assertThatThrownBy(() -> RunAdviceParser.parse("no", 0, List.of(), List.of(), TODAY))
                .isInstanceOf(ClaudeUnavailableException.class);
    }
}
