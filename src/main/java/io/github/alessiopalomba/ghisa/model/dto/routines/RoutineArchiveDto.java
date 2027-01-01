package io.github.alessiopalomba.ghisa.model.dto.routines;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** An archived routine as the Archivio page shows it: the copy we kept, and whether Hevy has it in the Archivio folder too. */
public record RoutineArchiveDto(
        UUID id,
        String routineId,
        String title,
        @Nullable String folderTitle,
        Instant archivedAt,
        boolean movedOnHevy,
        boolean hiddenInGhisa,
        List<RoutineEditExerciseDto> exercises) {

    public RoutineArchiveDto {
        exercises = List.copyOf(exercises);
    }
}
