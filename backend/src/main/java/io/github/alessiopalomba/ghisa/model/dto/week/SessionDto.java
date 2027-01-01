package io.github.alessiopalomba.ghisa.model.dto.week;

import io.github.alessiopalomba.ghisa.model.week.RunKind;
import io.github.alessiopalomba.ghisa.model.week.SessionKind;
import java.time.LocalTime;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** One session of the weekly program (ADR 0033). {@code weekday}: 1 = Monday to 7, {@code null} = every day. */
public record SessionDto(
        UUID id,
        @Nullable Integer weekday,
        LocalTime time,
        SessionKind kind,
        @Nullable String routineId,
        @Nullable RunKind runKind,
        @Nullable Integer durationSeconds,
        @Nullable Double distanceMeters,
        @Nullable String notes) {

    public SessionDto {
        notes = notes == null || notes.isBlank() ? null : notes;
    }
}
