package io.github.alessiopalomba.ghisa.service.metrics;

import static io.github.alessiopalomba.ghisa.service.metrics.MetricsTestData.set;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import org.junit.jupiter.api.Test;

class SetMetricsTests {

    @Test
    void volumeCountsWorkingSetsOnly() {
        assertThat(SetMetrics.volumeKg(set(0, "t", "x", 0, "normal", 100.0, 5))).isEqualTo(500);
        assertThat(SetMetrics.volumeKg(set(0, "t", "x", 0, "warmup", 100.0, 5))).isZero();
        assertThat(SetMetrics.volumeKg(set(0, "t", "x", 0, "normal", null, 5))).isZero();
        assertThat(SetMetrics.volumeKg(set(0, "t", "x", 0, "normal", 100.0, null)))
                .isZero();
    }

    @Test
    void oneRepMaxIsEpleyForOneToTwelveReps() {
        assertThat(SetMetrics.oneRepMaxKg(set(0, "t", "x", 0, "normal", 100.0, 5)))
                .isEqualTo(116.67);
        assertThat(SetMetrics.oneRepMaxKg(set(0, "t", "x", 0, "normal", 100.0, 1)))
                .isEqualTo(100);
        assertThat(SetMetrics.oneRepMaxKg(set(0, "t", "x", 0, "normal", 60.0, 12)))
                .isEqualTo(84);
    }

    @Test
    void oneRepMaxIsZeroWhereTheEstimateMeansNothing() {
        assertThat(SetMetrics.oneRepMaxKg(set(0, "t", "x", 0, "normal", 60.0, 13)))
                .isZero();
        assertThat(SetMetrics.oneRepMaxKg(set(0, "t", "x", 0, "normal", 60.0, 0)))
                .isZero();
        assertThat(SetMetrics.oneRepMaxKg(set(0, "t", "x", 0, "normal", 60.0, null)))
                .isZero();
        assertThat(SetMetrics.oneRepMaxKg(set(0, "t", "x", 0, "normal", null, 5)))
                .isZero();
        assertThat(SetMetrics.oneRepMaxKg(set(0, "t", "x", 0, "warmup", 60.0, 5)))
                .isZero();
    }

    @Test
    void maxWeightIgnoresWarmupsAndMissingWeights() {
        assertThat(SetMetrics.maxWeightKg(set(0, "t", "x", 0, "normal", 80.0, 5)))
                .isEqualTo(80);
        assertThat(SetMetrics.maxWeightKg(set(0, "t", "x", 0, "warmup", 80.0, 5)))
                .isZero();
        assertThat(SetMetrics.maxWeightKg(set(0, "t", "x", 0, "normal", null, 5)))
                .isZero();
    }

    @Test
    void weekStartIsTheMondayInTheUsersZone() {
        ZoneId rome = ZoneId.of("Europe/Rome");
        // Sunday 22:30 UTC is still Sunday in Rome (23:30); Sunday 23:30 UTC is already Monday there (00:30).
        assertThat(SetMetrics.weekStart(Instant.parse("2026-11-08T22:30:00Z"), rome))
                .isEqualTo(LocalDate.of(2026, 11, 2));
        assertThat(SetMetrics.weekStart(Instant.parse("2026-11-08T23:30:00Z"), rome))
                .isEqualTo(LocalDate.of(2026, 11, 9));
        assertThat(SetMetrics.weekStart(Instant.parse("2026-11-02T10:00:00Z"), rome))
                .isEqualTo(LocalDate.of(2026, 11, 2));
    }
}
