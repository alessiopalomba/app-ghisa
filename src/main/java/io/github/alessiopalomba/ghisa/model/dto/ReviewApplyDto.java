package io.github.alessiopalomba.ghisa.model.dto;

import java.util.List;
import org.jspecify.annotations.Nullable;

/** «Applica tutto»: {@code before} is what the proposal was shown against; {@code null} = leave as it is. */
public record ReviewApplyDto(
        ReviewStateDto before,
        @Nullable List<SessionDto> schedule,
        @Nullable List<MorningExerciseDto> morning) {}
