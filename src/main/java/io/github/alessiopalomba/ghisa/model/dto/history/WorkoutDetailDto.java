package io.github.alessiopalomba.ghisa.model.dto.history;

import java.util.List;

/** One workout with all its sets. */
public record WorkoutDetailDto(WorkoutSummaryDto summary, List<SetDto> sets) {}
