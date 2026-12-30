package io.github.alessiopalomba.ghisa.model.dto;

import java.time.LocalDate;
import java.util.List;

/** The summary shown when the app opens: where the user stands today, and what to look at. */
public record SummaryDto(
        LocalDate today, LocalDate lastWorkoutOn, Integer daysSinceLastWorkout, List<SignalDto> signals) {}
