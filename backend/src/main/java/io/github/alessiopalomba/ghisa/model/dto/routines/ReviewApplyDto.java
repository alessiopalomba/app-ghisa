package io.github.alessiopalomba.ghisa.model.dto.routines;

import io.github.alessiopalomba.ghisa.model.dto.week.MorningExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.week.ReviewStateDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionDto;
import java.util.List;
import org.jspecify.annotations.Nullable;

/** «Applica tutto»: {@code before} is what the proposal was shown against; {@code null} = leave as it is. */
public record ReviewApplyDto(
        ReviewStateDto before,
        @Nullable List<SessionDto> schedule,
        @Nullable List<MorningExerciseDto> morning) {}
