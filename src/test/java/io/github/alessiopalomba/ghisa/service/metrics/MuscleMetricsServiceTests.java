package io.github.alessiopalomba.ghisa.service.metrics;

import static io.github.alessiopalomba.ghisa.service.metrics.MetricsTestData.PROPERTIES;
import static io.github.alessiopalomba.ghisa.service.metrics.MetricsTestData.TEMPLATES;
import static io.github.alessiopalomba.ghisa.service.metrics.MetricsTestData.WORKOUTS;
import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.model.dto.metrics.MuscleVolumeDto;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class MuscleMetricsServiceTests {

    private final MuscleMetricsService service = new MuscleMetricsService(PROPERTIES);

    @Test
    void weeklySetsAndVolumePerPrimaryMuscleOldestWeekFirst() {
        List<MuscleVolumeDto> weekly = service.weekly(WORKOUTS, TEMPLATES);

        assertThat(weekly)
                .containsExactly(
                        new MuscleVolumeDto("hamstrings", LocalDate.of(2026, 11, 2), 1, 400),
                        new MuscleVolumeDto("quadriceps", LocalDate.of(2026, 11, 2), 2, 1000),
                        new MuscleVolumeDto("quadriceps", LocalDate.of(2026, 11, 9), 2, 945),
                        new MuscleVolumeDto("abdominals", LocalDate.of(2026, 11, 23), 1, 0));
    }

    @Test
    void exercisesWithoutAKnownMuscleAreLeftOut() {
        assertThat(service.weekly(WORKOUTS, List.of())).isEmpty();
    }
}
