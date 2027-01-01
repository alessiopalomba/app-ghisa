package io.github.alessiopalomba.ghisa.service.metrics;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseDetailDto;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExercisePointDto;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseSummaryDto;
import io.github.alessiopalomba.ghisa.model.dto.metrics.SignalDto;
import io.github.alessiopalomba.ghisa.model.metrics.SignalLevel;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

class ProgressSignalsTests {

    private static ExerciseDetailDto exercise(String id, String title, String muscle, Double... oneRepMax) {
        List<ExercisePointDto> history = new ArrayList<>();
        for (int i = 0; i < oneRepMax.length; i++) {
            history.add(new ExercisePointDto(
                    LocalDate.of(2026, 11, 1).plusDays(i * 7L), "w" + i, 50, oneRepMax[i], 1000, 4));
        }
        ExerciseSummaryDto summary = new ExerciseSummaryDto(
                id, title, muscle, List.of(), oneRepMax.length, 50, 0, 0, LocalDate.of(2026, 11, 20));
        return new ExerciseDetailDto(summary, history, null);
    }

    @Test
    void sameEstimateInTheLastTwoSessionsAfterThreeIsAPlateau() {
        List<SignalDto> signals =
                ProgressSignals.of(List.of(exercise("t1", "Leg Press", "quadriceps", 160.0, 173.33, 173.33)), Set.of());

        assertThat(signals).singleElement().satisfies(s -> {
            assertThat(s.code()).isEqualTo("PLATEAU");
            assertThat(s.level()).isEqualTo(SignalLevel.INFO);
            assertThat(s.title()).isEqualTo("Leg Press: fermo");
            assertThat(s.detail()).contains("160 kg → 173,3 kg → 173,3 kg").contains("+2,5 kg");
            assertThat(s.templateId()).isEqualTo("t1");
        });
    }

    @Test
    void aGainUnderOnePercentStillCountsAsAPlateau() {
        assertThat(ProgressSignals.of(List.of(exercise("t1", "Leg Press", null, 160.0, 173.33, 174.5)), Set.of()))
                .extracting(SignalDto::code)
                .containsExactly("PLATEAU");
        assertThat(ProgressSignals.of(List.of(exercise("t1", "Leg Press", null, 160.0, 173.33, 176.0)), Set.of()))
                .as("1.5% is progress")
                .extracting(SignalDto::code)
                .containsExactly("PROGRESS");
    }

    @Test
    void twoSessionsAreTooFewForAPlateau() {
        assertThat(ProgressSignals.of(List.of(exercise("t1", "Bulgarian", null, 12.67, 12.67)), Set.of()))
                .isEmpty();
    }

    @Test
    void risingEstimateIsGoodNews() {
        List<SignalDto> signals =
                ProgressSignals.of(List.of(exercise("t2", "Squat", "quadriceps", 101.33, 114.0, 117.17)), Set.of());

        assertThat(signals).singleElement().satisfies(s -> {
            assertThat(s.code()).isEqualTo("PROGRESS");
            assertThat(s.level()).isEqualTo(SignalLevel.GOOD);
            assertThat(s.title()).isEqualTo("Squat: +16%");
            assertThat(s.detail()).isEqualTo("1RM stimato da 101,3 kg a 117,2 kg in 3 sedute.");
        });
    }

    @Test
    void sessionsWithoutAnEstimateAreSkippedNotCountedAsZero() {
        List<SignalDto> signals =
                ProgressSignals.of(List.of(exercise("t3", "Calf Raise", "calves", 112.0, 133.0, null)), Set.of());

        assertThat(signals).singleElement().satisfies(s -> assertThat(s.title()).isEqualTo("Calf Raise: +19%"));
    }

    @Test
    void exercisesOfAnInjuredMuscleGetNoPushToProgress() {
        List<ExerciseDetailDto> list = List.of(
                exercise("t1", "Press", "shoulders", 60.0, 70.0, 80.0),
                exercise("t2", "Squat", "quadriceps", 100.0, 110.0, 120.0));

        assertThat(ProgressSignals.of(list, Set.of("shoulders")))
                .extracting(SignalDto::title)
                .containsExactly("Squat: +20%");
    }

    @Test
    void flatAndFallingEstimatesBelowTwoPercentGiveNothingWithTwoSessions() {
        assertThat(ProgressSignals.of(List.of(exercise("t1", "Row", null, 76.0, 76.0)), Set.of()))
                .isEmpty();
        assertThat(ProgressSignals.of(List.of(exercise("t1", "Row", null, 76.0, 70.0)), Set.of()))
                .isEmpty();
    }
}
