package io.github.alessiopalomba.hevyinsights.model.dto;

import java.util.List;

/** One workout with all its sets. */
public record WorkoutDetailDto(WorkoutSummaryDto summary, List<SetDto> sets) {
}