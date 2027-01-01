package io.github.alessiopalomba.ghisa.model.dto.hevy;

/** Whether the history was ever imported from Hevy: only then the scheduled sync runs. */
public record SyncStatusDto(boolean imported) {}
