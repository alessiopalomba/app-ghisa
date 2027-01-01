package io.github.alessiopalomba.ghisa.model.dto.history;

import java.time.Instant;
import java.util.List;

/** The sets of one exercise in the latest workout that has it. */
public record LastSetsDto(String templateId, String workoutId, Instant startTime, List<SetDto> sets) {}
