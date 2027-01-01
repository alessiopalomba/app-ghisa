package io.github.alessiopalomba.ghisa.service.metrics;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.dto.history.SetDto;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.model.history.WorkoutSource;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.Test;

class WorkoutComparisonTests {

    private static WorkoutDetailsDto workout(String id, String routine, String day, double kg) {
        Instant start = Instant.parse(day + "T10:00:00Z");
        return new WorkoutDetailsDto(
                id,
                "Gambe",
                routine,
                start,
                start.plusSeconds(3600),
                List.of(new SetDto(0, "t", "Squat", 0, "normal", kg, 5, null, null, null, null)),
                WorkoutSource.GHISA);
    }

    private static final List<WorkoutDetailsDto> ALL = List.of(
            workout("now", "legs", "2026-11-20", 100),
            workout("last", "legs", "2026-11-13", 90),
            workout("other", "push", "2026-11-15", 40),
            workout("later", "legs", "2026-11-27", 110),
            workout("free", null, "2026-11-01", 20));

    @Test
    void comparesWithThePreviousTimesOfTheSameRoutineOnly() {
        assertThat(WorkoutComparison.of(ALL, "now", ZoneOffset.UTC))
                .contains("2026-11-20 Gambe, 60 min, volume 500 kg", "2026-11-13", "volume +50 kg, serie 0")
                .doesNotContain("2026-11-15", "2026-11-27");
        assertThat(WorkoutComparison.of(ALL, "free", ZoneOffset.UTC)).contains("nessuna");
    }

    @Test
    void anUnknownWorkoutIsNotFound() {
        assertThatThrownBy(() -> WorkoutComparison.of(ALL, "nope", ZoneOffset.UTC))
                .isInstanceOf(ResourceNotFoundException.class);
    }
}
