package io.github.alessiopalomba.ghisa.model.dto;

/** How an import went: routines copied, and stored Hevy routines that could not be read. */
public record OwnRoutineImportDto(int imported, int skipped) {
}
