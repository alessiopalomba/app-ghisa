package io.github.alessiopalomba.ghisa.model.dto;

import io.github.alessiopalomba.ghisa.model.WorkoutSource;
import java.time.Instant;
import java.util.List;
import java.util.Objects;

/** A stored workout read into our own shape (the input of the metrics). */
public record WorkoutDetailsDto(
        String id,
        String title,
        String routineId,
        Instant startTime,
        Instant endTime,
        List<SetDto> sets,
        WorkoutSource source) {

    public WorkoutDetailsDto {
        Objects.requireNonNull(id, "id");
        Objects.requireNonNull(startTime, "startTime");
        sets = List.copyOf(sets);
    }
}
