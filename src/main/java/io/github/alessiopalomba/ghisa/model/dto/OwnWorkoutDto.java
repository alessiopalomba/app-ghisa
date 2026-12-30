package io.github.alessiopalomba.ghisa.model.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * A Ghisa workout as the phone sends it and as the export gives it back (ADR 0028). On a write the id of the path
 * wins over {@code id}. Not checked here: {@code WorkoutValidator} does it.
 */
public record OwnWorkoutDto(
        UUID id, String title, String routineId, Instant startTime, Instant endTime, List<SetDto> sets) {}
