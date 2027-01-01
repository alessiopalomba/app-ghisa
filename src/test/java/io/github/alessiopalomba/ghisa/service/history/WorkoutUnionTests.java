package io.github.alessiopalomba.ghisa.service.history;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.model.history.WorkoutSource;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

class WorkoutUnionTests {

    private static final WorkoutDetailsDto MINE = workout("mine", "18:00", "19:00");

    private static WorkoutDetailsDto workout(String id, String start, String end) {
        return new WorkoutDetailsDto(
                id,
                "T",
                null,
                at(start),
                end == null ? null : at(end),
                List.of(),
                "mine".equals(id) ? WorkoutSource.GHISA : WorkoutSource.HEVY);
    }

    private static Instant at(String time) {
        return Instant.parse("2026-11-02T" + time + ":00Z");
    }

    private static List<String> ids(WorkoutDetailsDto imported, WorkoutDetailsDto own) {
        return WorkoutUnion.of(List.of(imported), List.of(own)).stream()
                .map(WorkoutDetailsDto::id)
                .toList();
    }

    @Test
    void leavesOutAnImportedWorkoutThatSharesHalfOfTheLongerOne() {
        assertThat(ids(workout("h", "18:00", "19:00"), MINE)).containsExactly("mine");
        assertThat(ids(workout("h", "18:30", "19:30"), MINE)).containsExactly("mine");
        assertThat(ids(workout("h", "17:30", "18:30"), MINE)).containsExactly("mine");
        assertThat(ids(workout("h", "18:10", "18:40"), MINE)).containsExactly("mine");
        assertThat(ids(workout("h", "17:00", "19:00"), MINE)).containsExactly("mine");
    }

    @Test
    void keepsAnImportedWorkoutThatSharesLess() {
        assertThat(ids(workout("h", "18:31", "19:31"), MINE)).containsExactly("h", "mine");
        assertThat(ids(workout("h", "17:29", "18:29"), MINE)).containsExactly("h", "mine");
        assertThat(ids(workout("h", "18:10", "18:39"), MINE)).containsExactly("h", "mine");
        assertThat(ids(workout("h", "17:00", "19:01"), MINE)).containsExactly("h", "mine");
        assertThat(ids(workout("h", "19:00", "20:00"), MINE)).containsExactly("h", "mine");
        assertThat(ids(workout("h", "20:00", "21:00"), MINE)).containsExactly("h", "mine");
        assertThat(ids(workout("h", "18:00", null), MINE)).containsExactly("h", "mine");
    }

    @Test
    void twoWorkoutsWithNoLengthAreOneOnlyWhenTheyStartTogether() {
        WorkoutDetailsDto instant = workout("mine", "18:00", "18:00");
        assertThat(ids(workout("h", "18:00", null), instant)).containsExactly("mine");
        assertThat(ids(workout("h", "18:01", null), instant)).containsExactly("h", "mine");
    }
}
