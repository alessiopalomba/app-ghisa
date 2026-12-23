package io.github.alessiopalomba.ghisa.model.dto;

import java.util.List;

/**
 * A program: the days to create together, in one Hevy folder. {@code folderId} is set when the folder was already
 * created by an earlier try (some days failed): the retry sends only the days still missing, into the same folder.
 */
public record RoutineProgramRequestDto(String folderTitle, Long folderId, List<RoutineUpdateRequestDto> routines) {

    public RoutineProgramRequestDto {
        routines = routines == null ? List.of() : List.copyOf(routines);
    }
}
