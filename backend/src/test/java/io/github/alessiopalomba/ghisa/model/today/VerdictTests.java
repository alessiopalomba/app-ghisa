package io.github.alessiopalomba.ghisa.model.today;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class VerdictTests {

    @ParameterizedTest
    @CsvSource({
        "5,5,1,NORMAL",
        "3,3,3,NORMAL",
        "2,3,1,LIGHT",
        "3,2,1,LIGHT",
        "5,5,4,LIGHT",
        "1,3,4,LIGHT",
        "5,1,1,REST",
        "5,5,5,REST",
        "2,2,1,REST",
        "1,2,3,REST"
    })
    void followsTheFixedRules(int sleep, int energy, int soreness, Verdict expected) {
        Verdict.Judgement judgement = Verdict.of(sleep, energy, soreness);

        assertThat(judgement.verdict()).isEqualTo(expected);
        assertThat(judgement.reason()).isNotBlank();
    }
}
