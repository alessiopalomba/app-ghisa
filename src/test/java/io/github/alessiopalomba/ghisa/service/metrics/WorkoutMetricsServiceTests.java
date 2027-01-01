package io.github.alessiopalomba.ghisa.service.metrics;

import static io.github.alessiopalomba.ghisa.service.metrics.MetricsTestData.PROPERTIES;
import static io.github.alessiopalomba.ghisa.service.metrics.MetricsTestData.W1;
import static io.github.alessiopalomba.ghisa.service.metrics.MetricsTestData.W2;
import static io.github.alessiopalomba.ghisa.service.metrics.MetricsTestData.W3;
import static io.github.alessiopalomba.ghisa.service.metrics.MetricsTestData.WORKOUTS;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutSummaryDto;
import io.github.alessiopalomba.ghisa.model.dto.metrics.OverviewDto;
import io.github.alessiopalomba.ghisa.model.dto.week.WeekSummaryDto;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class WorkoutMetricsServiceTests {

    private final WorkoutMetricsService service = new WorkoutMetricsService(PROPERTIES);

    @Test
    void summariesAreNewestFirstWithVolumeDurationAndCounts() {
        List<WorkoutSummaryDto> summaries = service.summaries(WORKOUTS);

        assertThat(summaries).extracting(WorkoutSummaryDto::id).containsExactly("w3", "w2", "w1");
        WorkoutSummaryDto first = summaries.get(2);
        assertThat(first.volumeKg()).isEqualTo(1400);
        assertThat(first.durationMinutes()).isEqualTo(55);
        assertThat(first.exercises()).isEqualTo(2);
        assertThat(first.sets()).isEqualTo(4);
        assertThat(summaries.getFirst().durationMinutes()).as("no end time").isZero();
        assertThat(summaries.getFirst().volumeKg()).as("a plank has no weight").isZero();
    }

    @Test
    void overviewTotalsAndEveryWeekIncludingTheEmptyOne() {
        OverviewDto overview = service.overview(WORKOUTS);

        assertThat(overview.workouts()).isEqualTo(3);
        assertThat(overview.sets()).isEqualTo(7);
        assertThat(overview.totalVolumeKg()).isEqualTo(2345);
        assertThat(overview.lastWorkout()).isEqualTo(W3.startTime());
        assertThat(overview.averageWorkoutsPerWeek()).isEqualTo(0.75);
        assertThat(overview.weeks())
                .extracting(WeekSummaryDto::weekStart)
                .containsExactly(
                        LocalDate.of(2026, 11, 2),
                        LocalDate.of(2026, 11, 9),
                        LocalDate.of(2026, 11, 16),
                        LocalDate.of(2026, 11, 23));
        assertThat(overview.weeks()).extracting(WeekSummaryDto::workouts).containsExactly(1, 1, 0, 1);
        WeekSummaryDto firstWeek = overview.weeks().getFirst();
        assertThat(firstWeek.sets()).isEqualTo(4);
        assertThat(firstWeek.volumeKg()).isEqualTo(1400);
        assertThat(firstWeek.durationMinutes()).isEqualTo(55);
        assertThat(overview.weeks().get(2).volumeKg()).isZero();
    }

    @Test
    void routineGapIsTheAverageDaysBetweenSessions() {
        OverviewDto overview = service.overview(WORKOUTS);

        assertThat(overview.routines()).singleElement().satisfies(routine -> {
            assertThat(routine.routineId()).isEqualTo("r1");
            assertThat(routine.title()).isEqualTo("Lower");
            assertThat(routine.sessions()).isEqualTo(2);
            assertThat(routine.averageGapDays()).isEqualTo(7.0);
        });
    }

    @Test
    void aRoutineDoneOnceHasNoGap() {
        OverviewDto overview = service.overview(List.of(W1));

        assertThat(overview.routines()).singleElement().satisfies(routine -> {
            assertThat(routine.sessions()).isEqualTo(1);
            assertThat(routine.averageGapDays()).isNull();
        });
    }

    @Test
    void noWorkoutsGiveAnEmptyOverview() {
        OverviewDto overview = service.overview(List.of());

        assertThat(overview.workouts()).isZero();
        assertThat(overview.averageWorkoutsPerWeek()).isZero();
        assertThat(overview.lastWorkout()).isNull();
        assertThat(overview.weeks()).isEmpty();
        assertThat(overview.routines()).isEmpty();
    }

    @Test
    void detailHasTheSummaryAndAllSets() {
        assertThat(service.detail(WORKOUTS, "w2").summary().volumeKg()).isEqualTo(945);
        assertThat(service.detail(WORKOUTS, "w1").sets()).hasSize(4);
        assertThat(service.detail(List.of(W2), "w2").summary().id()).isEqualTo("w2");
    }

    @Test
    void unknownWorkoutIsNotFound() {
        assertThatThrownBy(() -> service.detail(WORKOUTS, "nope"))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("No workout nope");
    }
}
