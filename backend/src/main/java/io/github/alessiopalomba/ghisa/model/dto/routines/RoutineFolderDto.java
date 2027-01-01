package io.github.alessiopalomba.ghisa.model.dto.routines;

import org.jspecify.annotations.Nullable;

/** A Hevy routine folder as stored: {@code index} is Hevy's order (null when Hevy gave none). */
public record RoutineFolderDto(
        long id, @Nullable String title, @Nullable Integer index) {}
