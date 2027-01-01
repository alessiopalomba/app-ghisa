package io.github.alessiopalomba.ghisa.model.dto.routines;

import org.jspecify.annotations.Nullable;

/** How often a routine is done: its sessions and the average days between two of them ({@code null} for one session). */
public record RoutineGapDto(
        String routineId,
        @Nullable String title,
        int sessions,
        @Nullable Double averageGapDays) {}
