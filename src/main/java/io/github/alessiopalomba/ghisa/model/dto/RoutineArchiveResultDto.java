package io.github.alessiopalomba.ghisa.model.dto;

import java.util.List;
import org.jspecify.annotations.Nullable;

/** What archiving a phase did: the id of the Hevy folder "Archivio" (null if no move was tried) and each routine. */
public record RoutineArchiveResultDto(@Nullable Long folderId, List<RoutineArchiveItemDto> routines) {

    public RoutineArchiveResultDto {
        routines = List.copyOf(routines);
    }
}
