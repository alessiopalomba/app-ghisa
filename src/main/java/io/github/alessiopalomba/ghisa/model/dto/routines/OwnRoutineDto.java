package io.github.alessiopalomba.ghisa.model.dto.routines;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * A routine made in Ghisa (ADR 0029). In a {@code PUT} the {@code id}, {@code sourceHevyId} and {@code updatedAt}
 * are ignored: the server decides them.
 * {@code expectedUpdatedAt} is only for a {@code PUT}: the {@code updatedAt} the client read.
 */
public record OwnRoutineDto(
        UUID id,
        String title,
        @Nullable String folder,
        @Nullable String sourceHevyId,
        Instant updatedAt,
        List<OwnRoutineExerciseDto> exercises,
        @JsonInclude(JsonInclude.Include.NON_NULL) Instant expectedUpdatedAt) {

    public OwnRoutineDto {
        folder = folder == null || folder.isBlank() ? null : folder;
    }
}
