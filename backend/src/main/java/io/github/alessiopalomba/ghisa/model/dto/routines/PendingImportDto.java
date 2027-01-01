package io.github.alessiopalomba.ghisa.model.dto.routines;

import java.util.List;

/**
 * The stored Hevy routines with no copy in Ghisa yet. {@code referenced}: the ids of those the active plan or the
 * weekly program use, shown and started as before until they are imported.
 */
public record PendingImportDto(int count, List<RoutineDetailsDto> routines, List<String> referenced) {}
