package io.github.alessiopalomba.ghisa.model.dto.week;

import java.util.List;
import org.jspecify.annotations.Nullable;

/** The coach's look at the week: what should change, {@code null} = leave as it is. Nothing is saved. */
public record ReviewDto(
        String answer,
        @Nullable List<SessionDto> schedule,
        @Nullable List<MorningExerciseDto> morning,
        double costUsd) {}
