package io.github.alessiopalomba.ghisa.model.dto.routines;

import java.util.List;

/**
 * A draft routine from Claude, never saved. {@code unmatched} are the exercise names Claude used that match no Hevy
 * exercise: they are not in {@code exercises}, the user adds them by hand.
 */
public record RoutineProposalDto(
        String title,
        String rationale,
        List<RoutineEditExerciseDto> exercises,
        List<String> unmatched,
        double costUsd) {

    public RoutineProposalDto {
        exercises = List.copyOf(exercises);
        unmatched = List.copyOf(unmatched);
    }
}
