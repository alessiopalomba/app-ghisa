package io.github.alessiopalomba.ghisa.service.metrics;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.model.dto.metrics.MuscleVolumeDto;
import io.github.alessiopalomba.ghisa.model.dto.metrics.SignalDto;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class BalanceSignalsTests {

    private static MuscleVolumeDto sets(String muscle, String week, int count) {
        return new MuscleVolumeDto(muscle, LocalDate.parse(week), count, 0);
    }

    @Test
    void morePushThanOneAndAHalfTimesPullIsFlagged() {
        Optional<SignalDto> signal = BalanceSignals.of(List.of(
                sets("chest", "2026-11-09", 7),
                sets("shoulders", "2026-11-09", 6),
                sets("triceps", "2026-11-09", 2),
                sets("lats", "2026-11-09", 3),
                sets("upper_back", "2026-11-09", 4),
                sets("biceps", "2026-11-09", 2)));

        assertThat(signal).hasValueSatisfying(s -> {
            assertThat(s.code()).isEqualTo("PUSH_PULL");
            assertThat(s.title()).isEqualTo("Poca trazione rispetto alla spinta");
            assertThat(s.detail()).startsWith("15 serie di spinta contro 9 di trazione");
        });
    }

    @Test
    void morePullThanOneAndAHalfTimesPushIsFlaggedToo() {
        assertThat(BalanceSignals.of(List.of(sets("lats", "2026-11-09", 12), sets("chest", "2026-11-09", 6))))
                .hasValueSatisfying(s -> assertThat(s.title()).isEqualTo("Poca spinta rispetto alla trazione"));
    }

    @Test
    void ratioAtOrBelowOneAndAHalfIsBalanced() {
        assertThat(BalanceSignals.of(List.of(sets("chest", "2026-11-09", 12), sets("lats", "2026-11-09", 8))))
                .isEmpty();
    }

    @Test
    void underTwelveSetsInTotalIsNotEnoughToJudge() {
        assertThat(BalanceSignals.of(List.of(sets("chest", "2026-11-09", 8), sets("lats", "2026-11-09", 2))))
                .isEmpty();
        assertThat(BalanceSignals.of(List.of())).isEmpty();
    }

    @Test
    void onlyTheLastFourWeeksWithDataCount() {
        List<MuscleVolumeDto> weekly = List.of(
                sets("chest", "2026-10-12", 30),
                sets("lats", "2026-11-02", 6),
                sets("chest", "2026-11-02", 6),
                sets("lats", "2026-11-23", 6),
                sets("chest", "2026-11-23", 6));

        assertThat(BalanceSignals.of(weekly))
                .as("the old chest week is outside the window")
                .isEmpty();
    }

    @Test
    void otherMusclesDoNotCount() {
        assertThat(BalanceSignals.of(List.of(
                        sets("quadriceps", "2026-11-09", 40),
                        sets("chest", "2026-11-09", 6),
                        sets("lats", "2026-11-09", 6))))
                .isEmpty();
    }

    @Test
    void exactlyTwelveSetsAreEnoughToJudge() {
        assertThat(BalanceSignals.of(List.of(sets("chest", "2026-11-09", 10), sets("lats", "2026-11-09", 2))))
                .isPresent();
    }

    @Test
    void exactlyOneAndAHalfTimesIsStillBalancedInBothDirections() {
        assertThat(BalanceSignals.of(List.of(sets("chest", "2026-11-09", 9), sets("lats", "2026-11-09", 6))))
                .isEmpty();
        assertThat(BalanceSignals.of(List.of(sets("chest", "2026-11-09", 6), sets("lats", "2026-11-09", 9))))
                .isEmpty();
    }
}
