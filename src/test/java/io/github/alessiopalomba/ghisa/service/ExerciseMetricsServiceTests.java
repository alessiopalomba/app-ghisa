package io.github.alessiopalomba.ghisa.service;

import static io.github.alessiopalomba.ghisa.service.MetricsTestData.CURL;
import static io.github.alessiopalomba.ghisa.service.MetricsTestData.PLANK;
import static io.github.alessiopalomba.ghisa.service.MetricsTestData.PROPERTIES;
import static io.github.alessiopalomba.ghisa.service.MetricsTestData.ROUTINES;
import static io.github.alessiopalomba.ghisa.service.MetricsTestData.SQUAT;
import static io.github.alessiopalomba.ghisa.service.MetricsTestData.TEMPLATES;
import static io.github.alessiopalomba.ghisa.service.MetricsTestData.WORKOUTS;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.dto.ExerciseDetailDto;
import io.github.alessiopalomba.ghisa.model.dto.ExercisePointDto;
import io.github.alessiopalomba.ghisa.model.dto.ExerciseSummaryDto;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class ExerciseMetricsServiceTests {

    private final ExerciseMetricsService service = new ExerciseMetricsService(PROPERTIES);

    @Test
    void summariesAreMostRecentlyDoneFirst() {
        List<ExerciseSummaryDto> summaries = service.summaries(WORKOUTS, TEMPLATES);

        assertThat(summaries).extracting(ExerciseSummaryDto::templateId).containsExactly(PLANK, SQUAT, CURL);
        ExerciseSummaryDto squat = summaries.get(1);
        assertThat(squat.title()).isEqualTo("Squat (Barbell)");
        assertThat(squat.primaryMuscleGroup()).isEqualTo("quadriceps");
        assertThat(squat.secondaryMuscleGroups()).containsExactly("glutes");
        assertThat(squat.sessions()).isEqualTo(2);
        assertThat(squat.maxWeightKg()).as("the warm-up does not count").isEqualTo(105);
        assertThat(squat.bestOneRepMaxKg()).isEqualTo(122.5);
        assertThat(squat.totalVolumeKg()).isEqualTo(1945);
        assertThat(squat.lastDone()).isEqualTo(LocalDate.of(2026, 11, 9));
    }

    @Test
    void anExerciseWithoutWeightsHasZeros() {
        ExerciseSummaryDto plank = service.summaries(WORKOUTS, TEMPLATES).getFirst();

        assertThat(plank.maxWeightKg()).isZero();
        assertThat(plank.bestOneRepMaxKg()).isZero();
        assertThat(plank.totalVolumeKg()).isZero();
    }

    @Test
    void withoutATemplateTheNameComesFromTheWorkoutAndMusclesAreUnknown() {
        ExerciseSummaryDto squat = service.summaries(WORKOUTS, List.of()).stream()
                .filter(s -> s.templateId().equals(SQUAT))
                .findFirst()
                .orElseThrow();

        assertThat(squat.title()).isEqualTo("Squat");
        assertThat(squat.primaryMuscleGroup()).isNull();
        assertThat(squat.secondaryMuscleGroups()).isEmpty();
    }

    @Test
    void detailHasOneOldestFirstPointPerWorkoutAndThePlannedRest() {
        ExerciseDetailDto detail = service.detail(SQUAT, WORKOUTS, TEMPLATES, ROUTINES);

        assertThat(detail.history()).hasSize(2);
        ExercisePointDto first = detail.history().getFirst();
        assertThat(first.date()).isEqualTo(LocalDate.of(2026, 11, 2));
        assertThat(first.workoutId()).isEqualTo("w1");
        assertThat(first.maxWeightKg()).isEqualTo(100);
        assertThat(first.oneRepMaxKg()).isEqualTo(116.67);
        assertThat(first.volumeKg()).isEqualTo(1000);
        assertThat(first.sets()).as("working sets only").isEqualTo(2);
        assertThat(detail.history().get(1).date()).isEqualTo(LocalDate.of(2026, 11, 9));
        assertThat(detail.plannedRestSeconds()).isEqualTo(150);
    }

    @Test
    void plannedRestIsNullWhenNoRoutineSetsIt() {
        assertThat(service.detail(CURL, WORKOUTS, TEMPLATES, ROUTINES).plannedRestSeconds())
                .isNull();
        assertThat(service.detail(SQUAT, WORKOUTS, TEMPLATES, List.of()).plannedRestSeconds())
                .isNull();
    }

    @Test
    void unknownExerciseIsNotFound() {
        assertThatThrownBy(() -> service.detail("nope", WORKOUTS, TEMPLATES, ROUTINES))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("No exercise nope in any workout");
    }

    @Test
    void lastSetsTakesEachExerciseFromItsLatestWorkout() {
        var last = new ExerciseMetricsService(MetricsTestData.PROPERTIES).lastSets(MetricsTestData.WORKOUTS);

        assertThat(last)
                .extracting(l ->
                        l.templateId() + " " + l.workoutId() + " " + l.sets().size())
                .containsExactly("t-plank w3 1", "t-squat w2 2", "t-curl w1 1");
        assertThat(last.get(1).startTime()).isEqualTo(MetricsTestData.W2.startTime());
        var unknown = new io.github.alessiopalomba.ghisa.model.dto.WorkoutDetailsDto(
                "w4",
                "T",
                null,
                MetricsTestData.W3.startTime(),
                null,
                java.util.List.of(MetricsTestData.set(0, null, "?", 0, "normal", null, 5)),
                io.github.alessiopalomba.ghisa.model.WorkoutSource.HEVY);
        assertThat(new ExerciseMetricsService(MetricsTestData.PROPERTIES).lastSets(java.util.List.of(unknown)))
                .as("a set with no exercise id has no last time")
                .isEmpty();
    }
}
