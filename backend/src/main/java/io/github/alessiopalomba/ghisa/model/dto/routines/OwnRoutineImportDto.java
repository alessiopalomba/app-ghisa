package io.github.alessiopalomba.ghisa.model.dto.routines;

import java.util.List;

/**
 * How an import went: routines copied, stored Hevy routines that could not be read, and the titles of those copied
 * only in part because they exceed Ghisa's limits.
 */
public record OwnRoutineImportDto(int imported, int skipped, List<String> cut) {}
