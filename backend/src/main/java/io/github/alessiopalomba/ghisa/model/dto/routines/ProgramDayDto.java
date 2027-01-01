package io.github.alessiopalomba.ghisa.model.dto.routines;

import java.util.List;

/** One training day of a proposed program: a draft routine, never saved. */
public record ProgramDayDto(String name, List<RoutineEditExerciseDto> exercises, List<String> unmatched) {

    public ProgramDayDto {
        exercises = List.copyOf(exercises);
        unmatched = List.copyOf(unmatched);
    }
}
