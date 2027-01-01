package io.github.alessiopalomba.ghisa.service.metrics;

import static io.github.alessiopalomba.ghisa.service.metrics.MetricsTestData.PROPERTIES;
import static io.github.alessiopalomba.ghisa.service.metrics.MetricsTestData.SQUAT;
import static io.github.alessiopalomba.ghisa.service.metrics.MetricsTestData.TEMPLATES;
import static io.github.alessiopalomba.ghisa.service.metrics.MetricsTestData.WORKOUTS;
import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.model.dto.metrics.SignalDto;
import io.github.alessiopalomba.ghisa.model.dto.metrics.SummaryDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryDto;
import io.github.alessiopalomba.ghisa.model.metrics.SignalLevel;
import io.github.alessiopalomba.ghisa.model.profile.EstimateSource;
import io.github.alessiopalomba.ghisa.model.profile.InjuryKind;
import io.github.alessiopalomba.ghisa.model.profile.InjuryStatus;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class SummaryServiceTests {

    private static final LocalDate TODAY = LocalDate.of(2026, 12, 23);

    private final SummaryService service = new SummaryService(
            new WorkoutMetricsService(PROPERTIES),
            new ExerciseMetricsService(PROPERTIES),
            new MuscleMetricsService(PROPERTIES),
            PROPERTIES);

    private static InjuryDto injury(InjuryStatus status, String... muscles) {
        return new InjuryDto(
                UUID.randomUUID(),
                "spalla",
                InjuryKind.MUSCLE,
                null,
                null,
                status,
                List.of(muscles),
                LocalDate.of(2026, 11, 25),
                null,
                (EstimateSource) null,
                null,
                null,
                null,
                null);
    }

    @Test
    void stoppedUserGetsTheWarningsFirstThenTheGoodNews() {
        SummaryDto summary = service.summary(WORKOUTS, TEMPLATES, List.of(), TODAY);

        assertThat(summary.today()).isEqualTo(TODAY);
        assertThat(summary.lastWorkoutOn()).isEqualTo(LocalDate.of(2026, 11, 23));
        assertThat(summary.daysSinceLastWorkout()).isEqualTo(30);
        assertThat(summary.signals())
                .extracting(SignalDto::code)
                .containsExactly("INACTIVE", "VOLUME_DROP", "PROGRESS");
        assertThat(summary.signals())
                .extracting(SignalDto::level)
                .containsExactly(SignalLevel.WARN, SignalLevel.WARN, SignalLevel.GOOD);
        assertThat(summary.signals().get(2).templateId()).isEqualTo(SQUAT);
    }

    @Test
    void anOpenInjuryReplacesTheStoppedWarningAndSilencesProgressOnThatMuscle() {
        SummaryDto summary =
                service.summary(WORKOUTS, TEMPLATES, List.of(injury(InjuryStatus.ACTIVE, "quadriceps")), TODAY);

        assertThat(summary.signals())
                .extracting(SignalDto::code)
                .containsExactly("VOLUME_DROP", "INJURY_EXERCISES", "INJURY")
                .doesNotContain("INACTIVE", "PROGRESS");
        assertThat(summary.signals().get(1).detail()).contains("Squat (Barbell)");
    }

    @Test
    void aResolvedInjuryIsLeftOutOfTheSummary() {
        SummaryDto summary =
                service.summary(WORKOUTS, TEMPLATES, List.of(injury(InjuryStatus.RESOLVED, "quadriceps")), TODAY);

        assertThat(summary.signals())
                .extracting(SignalDto::code)
                .containsExactly("INACTIVE", "VOLUME_DROP", "PROGRESS");
    }

    @Test
    void withTooFewWorkoutsOnlyTheDataNoticeAndInjuriesAppear() {
        SummaryDto summary = service.summary(
                List.of(WORKOUTS.getFirst()), TEMPLATES, List.of(injury(InjuryStatus.RECOVERING, "chest")), TODAY);

        assertThat(summary.signals()).extracting(SignalDto::code).containsExactly("INSUFFICIENT_DATA", "INJURY");
    }

    @Test
    void noWorkoutsGivesAnEmptyStateWithoutDates() {
        SummaryDto summary = service.summary(List.of(), TEMPLATES, List.of(), TODAY);

        assertThat(summary.lastWorkoutOn()).isNull();
        assertThat(summary.daysSinceLastWorkout()).isNull();
        assertThat(summary.signals()).extracting(SignalDto::code).containsExactly("NO_DATA");
    }
}
