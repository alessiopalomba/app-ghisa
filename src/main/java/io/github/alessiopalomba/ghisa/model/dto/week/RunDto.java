package io.github.alessiopalomba.ghisa.model.dto.week;

import io.github.alessiopalomba.ghisa.model.week.RunKind;
import java.time.LocalDate;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** A run typed in by the user; {@code date} is the day where they are. In a {@code PUT} the {@code id} is ignored. */
public record RunDto(
        UUID id,
        LocalDate date,
        RunKind kind,
        @Nullable Integer durationSeconds,
        @Nullable Double distanceMeters,
        @Nullable Integer effort,
        @Nullable String notes) {

    public RunDto {
        notes = notes == null || notes.isBlank() ? null : notes;
    }
}
