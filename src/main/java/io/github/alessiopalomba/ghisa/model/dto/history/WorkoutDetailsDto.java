package io.github.alessiopalomba.ghisa.model.dto.history;

import io.github.alessiopalomba.ghisa.model.history.WorkoutSource;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import org.jspecify.annotations.Nullable;

/** A stored workout read into our own shape (the input of the metrics). */
public record WorkoutDetailsDto(
        String id,
        @Nullable String title,
        @Nullable String routineId,
        Instant startTime,
        @Nullable Instant endTime,
        List<SetDto> sets,
        WorkoutSource source) {

    public WorkoutDetailsDto {
        Objects.requireNonNull(id, "id");
        Objects.requireNonNull(startTime, "startTime");
        sets = List.copyOf(sets);
    }
}
