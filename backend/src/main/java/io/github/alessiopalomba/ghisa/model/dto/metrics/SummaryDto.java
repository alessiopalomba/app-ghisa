package io.github.alessiopalomba.ghisa.model.dto.metrics;

import java.time.LocalDate;
import java.util.List;
import org.jspecify.annotations.Nullable;

/** The summary shown when the app opens: where the user stands today, and what to look at. */
public record SummaryDto(
        LocalDate today,
        @Nullable LocalDate lastWorkoutOn,
        @Nullable Integer daysSinceLastWorkout,
        List<SignalDto> signals) {}
