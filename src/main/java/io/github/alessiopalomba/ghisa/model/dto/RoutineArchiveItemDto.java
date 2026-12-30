package io.github.alessiopalomba.ghisa.model.dto;

import org.jspecify.annotations.Nullable;

/**
 * One routine being archived: its copy is kept when it exists; {@code movedOnHevy} says whether Hevy has moved it, {@code gone}
 * that it is not among the stored routines (deleted on Hevy, or never synced) so there was nothing to archive, {@code message} why not.
 */
public record RoutineArchiveItemDto(
        String routineId,
        String title,
        boolean movedOnHevy,
        boolean gone,
        @Nullable String message) {}
