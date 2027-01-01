package io.github.alessiopalomba.ghisa.service.history;

import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.stream.Stream;

/**
 * Puts the two sources together (ADR 0028): while both apps are used the same session is recorded twice, so an
 * imported workout is left out (it stays in the database) when it overlaps a Ghisa one for at least half of the
 * longer of the two.
 */
final class WorkoutUnion {

    private WorkoutUnion() {}

    static List<WorkoutDetailsDto> of(List<WorkoutDetailsDto> imported, List<WorkoutDetailsDto> own) {
        return Stream.concat(
                        imported.stream().filter(other -> own.stream().noneMatch(mine -> sameSession(other, mine))),
                        own.stream())
                .toList();
    }

    /** Two workouts with no length are the same session only if they start together. */
    private static boolean sameSession(WorkoutDetailsDto one, WorkoutDetailsDto other) {
        Duration longer = max(length(one), length(other));
        if (longer.isZero()) {
            return one.startTime().equals(other.startTime());
        }
        Instant from = one.startTime().isAfter(other.startTime()) ? one.startTime() : other.startTime();
        Instant to = end(one).isBefore(end(other)) ? end(one) : end(other);
        return Duration.between(from, to).multipliedBy(2).compareTo(longer) >= 0;
    }

    private static Duration max(Duration one, Duration other) {
        return one.compareTo(other) >= 0 ? one : other;
    }

    private static Duration length(WorkoutDetailsDto workout) {
        return Duration.between(workout.startTime(), end(workout));
    }

    private static Instant end(WorkoutDetailsDto workout) {
        return workout.endTime() == null ? workout.startTime() : workout.endTime();
    }
}
