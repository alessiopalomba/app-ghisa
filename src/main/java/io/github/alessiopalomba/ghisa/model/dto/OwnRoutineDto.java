package io.github.alessiopalomba.ghisa.model.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * A routine made in Ghisa (ADR 0029). In a {@code PUT} the {@code id}, {@code sourceHevyId} and {@code updatedAt}
 * are ignored: the server decides them.
 */
public record OwnRoutineDto(UUID id, String title, String folder, String sourceHevyId, Instant updatedAt,
        List<OwnRoutineExerciseDto> exercises) {

    public OwnRoutineDto {
        folder = folder == null || folder.isBlank() ? null : folder;
    }
}
