package io.github.alessiopalomba.ghisa.service.metrics;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.metrics.OverviewDto;
import io.github.alessiopalomba.ghisa.model.dto.metrics.SignalDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineGapDto;
import io.github.alessiopalomba.ghisa.model.dto.week.WeekSummaryDto;
import io.github.alessiopalomba.ghisa.model.metrics.SignalLevel;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class ActivitySignalsTests {

    private static final ZoneId ROME = ZoneId.of("Europe/Rome");
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 23);

    private static WorkoutDetailsDto workout(String day, String routineId) {
        return new WorkoutDetailsDto(
                day,
                "T",
                routineId,
                Instant.parse(day + "T12:00:00Z"),
                null,
                List.of(),
                io.github.alessiopalomba.ghisa.model.history.WorkoutSource.HEVY);
    }

    private static List<WorkoutDetailsDto> workouts(String... days) {
        return java.util.Arrays.stream(days).map(d -> workout(d, null)).toList();
    }

    private static WeekSummaryDto week(String day, double volume) {
        return new WeekSummaryDto(LocalDate.parse(day), 1, 10, volume, 50);
    }

    private static OverviewDto overview(List<WeekSummaryDto> weeks, List<RoutineGapDto> routines) {
        return new OverviewDto(3, 30, 0, 1.5, null, weeks, routines);
    }

    private static List<String> codes(List<SignalDto> signals) {
        return signals.stream().map(SignalDto::code).toList();
    }

    @Test
    void noWorkoutsSaysThereIsNothingYet() {
        assertThat(codes(ActivitySignals.of(List.of(), overview(List.of(), List.of()), TODAY, ROME, false)))
                .containsExactly("NO_DATA");
    }

    @Test
    void fewerThanThreeWorkoutsAreNotEnoughForAJudgement() {
        List<SignalDto> signals = ActivitySignals.of(
                workouts("2026-11-01", "2026-11-08"), overview(List.of(), List.of()), TODAY, ROME, false);

        assertThat(signals).singleElement().satisfies(s -> {
            assertThat(s.code()).isEqualTo("INSUFFICIENT_DATA");
            assertThat(s.detail()).contains("ne ho 2");
        });
    }

    @Test
    void stoppedMeansMoreThanFourteenDaysSinceTheLastWorkout() {
        OverviewDto overview = overview(List.of(), List.of());

        assertThat(codes(ActivitySignals.of(
                        workouts("2026-11-01", "2026-11-08", "2026-12-09"), overview, TODAY, ROME, false)))
                .as("14 days")
                .isEmpty();
        List<SignalDto> stopped =
                ActivitySignals.of(workouts("2026-11-01", "2026-11-08", "2026-12-08"), overview, TODAY, ROME, false);
        assertThat(stopped).singleElement().satisfies(s -> {
            assertThat(s.code()).isEqualTo("INACTIVE");
            assertThat(s.level()).isEqualTo(SignalLevel.WARN);
            assertThat(s.title()).isEqualTo("Fermo da 15 giorni");
            assertThat(s.detail()).contains("8 dic 2026").contains("1,5 volte a settimana");
        });
    }

    @Test
    void anInjuredUserIsNotToldOffForResting() {
        assertThat(ActivitySignals.of(
                        workouts("2026-11-01", "2026-11-08", "2026-11-15"),
                        overview(List.of(), List.of()),
                        TODAY,
                        ROME,
                        true))
                .isEmpty();
    }

    @Test
    void aRoutineIsLateAfterOneAndAHalfTimesItsUsualGap() {
        List<RoutineGapDto> routines = List.of(new RoutineGapDto("r1", "Upper", 3, 7.0));
        List<WorkoutDetailsDto> onTime =
                List.of(workout("2026-11-20", null), workout("2026-12-13", "r1"), workout("2026-12-20", null));
        List<WorkoutDetailsDto> late =
                List.of(workout("2026-11-20", null), workout("2026-12-11", "r1"), workout("2026-12-20", null));

        assertThat(ActivitySignals.of(onTime, overview(List.of(), routines), TODAY, ROME, false))
                .as("10 days of 10.5")
                .isEmpty();
        assertThat(ActivitySignals.of(late, overview(List.of(), routines), TODAY, ROME, false))
                .singleElement()
                .satisfies(s -> {
                    assertThat(s.code()).isEqualTo("ROUTINE_LATE");
                    assertThat(s.title()).isEqualTo("Scheda in ritardo: Upper");
                    assertThat(s.detail())
                            .contains("11 dic 2026")
                            .contains("12 giorni fa")
                            .contains("ogni 7 giorni");
                });
    }

    @Test
    void aRoutineDoneOnceHasNoUsualGapToCompareWith() {
        List<RoutineGapDto> routines = List.of(new RoutineGapDto("r1", "Upper", 1, null));
        List<WorkoutDetailsDto> list =
                List.of(workout("2026-11-20", null), workout("2026-12-01", "r1"), workout("2026-12-20", null));

        assertThat(ActivitySignals.of(list, overview(List.of(), routines), TODAY, ROME, false))
                .isEmpty();
    }

    @Test
    void volumeDropsBelowSeventyPercentOfTheThreePreviousWeeks() {
        List<WorkoutDetailsDto> recent = workouts("2026-12-01", "2026-12-10", "2026-12-20");
        List<WeekSummaryDto> dropped = new ArrayList<>(List.of(
                week("2026-11-23", 100), week("2026-11-30", 100), week("2026-12-07", 100), week("2026-12-14", 69)));
        List<WeekSummaryDto> ok = new ArrayList<>(dropped.subList(0, 3));
        ok.add(week("2026-12-14", 70));

        assertThat(ActivitySignals.of(recent, overview(dropped, List.of()), TODAY, ROME, false))
                .singleElement()
                .satisfies(s -> {
                    assertThat(s.code()).isEqualTo("VOLUME_DROP");
                    assertThat(s.detail()).contains("31% di volume in meno").contains("14 dic 2026");
                });
        assertThat(ActivitySignals.of(recent, overview(ok, List.of()), TODAY, ROME, false))
                .as("exactly 70%")
                .isEmpty();
        assertThat(ActivitySignals.of(recent, overview(dropped.subList(1, 4), List.of()), TODAY, ROME, false))
                .as("three weeks are too few")
                .isEmpty();
    }

    @Test
    void anEmptyPastGivesNoDropSignal() {
        List<WeekSummaryDto> weeks =
                List.of(week("2026-11-23", 0), week("2026-11-30", 0), week("2026-12-07", 0), week("2026-12-14", 0));

        assertThat(ActivitySignals.of(
                        workouts("2026-12-01", "2026-12-10", "2026-12-20"),
                        overview(weeks, List.of()),
                        TODAY,
                        ROME,
                        false))
                .isEmpty();
    }

    @Test
    void aRoutineAtExactlyOneAndAHalfTimesItsGapIsNotLateYet() {
        List<RoutineGapDto> routines = List.of(new RoutineGapDto("r1", "Upper", 3, 8.0));
        List<WorkoutDetailsDto> atLimit =
                List.of(workout("2026-11-20", null), workout("2026-12-11", "r1"), workout("2026-12-20", null));
        List<WorkoutDetailsDto> beyond =
                List.of(workout("2026-11-20", null), workout("2026-12-10", "r1"), workout("2026-12-20", null));

        assertThat(ActivitySignals.of(atLimit, overview(List.of(), routines), TODAY, ROME, false))
                .as("12 days of 12")
                .isEmpty();
        assertThat(codes(ActivitySignals.of(beyond, overview(List.of(), routines), TODAY, ROME, false)))
                .as("13 days of 12")
                .containsExactly("ROUTINE_LATE");
    }

    @Test
    void theLatestSessionOfARoutineCountsWhateverTheOrder() {
        List<RoutineGapDto> routines = List.of(new RoutineGapDto("r1", "Upper", 3, 8.0));
        List<WorkoutDetailsDto> oldFirst =
                List.of(workout("2026-12-05", "r1"), workout("2026-12-11", "r1"), workout("2026-12-20", null));
        List<WorkoutDetailsDto> newFirst =
                List.of(workout("2026-12-11", "r1"), workout("2026-12-05", "r1"), workout("2026-12-20", null));

        assertThat(ActivitySignals.of(oldFirst, overview(List.of(), routines), TODAY, ROME, false))
                .isEmpty();
        assertThat(ActivitySignals.of(newFirst, overview(List.of(), routines), TODAY, ROME, false))
                .isEmpty();
    }
}
