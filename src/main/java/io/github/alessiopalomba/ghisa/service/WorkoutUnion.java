package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.model.dto.WorkoutDetailsDto;
import java.time.Instant;
import java.util.List;
import java.util.stream.Stream;

/**
 * Puts the two sources together (ADR 0028): while both apps are used the same session is recorded twice, so an
 * imported workout that overlaps in time a Ghisa one is left out (it stays in the database).
 */
final class WorkoutUnion {

    private WorkoutUnion() {
    }

    static List<WorkoutDetailsDto> of(List<WorkoutDetailsDto> imported, List<WorkoutDetailsDto> own) {
        return Stream.concat(
                imported.stream().filter(other -> own.stream().noneMatch(mine -> overlap(other, mine))),
                own.stream()).toList();
    }

    /** Touching ends do not overlap; the same start does, also when one has no length. */
    private static boolean overlap(WorkoutDetailsDto one, WorkoutDetailsDto other) {
        return one.startTime().equals(other.startTime())
                || one.startTime().isBefore(end(other)) && other.startTime().isBefore(end(one));
    }

    private static Instant end(WorkoutDetailsDto workout) {
        return workout.endTime() == null ? workout.startTime() : workout.endTime();
    }
}
