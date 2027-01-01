package io.github.alessiopalomba.ghisa.model.dto.routines;

import java.time.Instant;

/** A routine of Ghisa that is in the archive, and since when. */
public record ArchivedRoutineDto(Instant archivedAt, OwnRoutineDto routine) {}
