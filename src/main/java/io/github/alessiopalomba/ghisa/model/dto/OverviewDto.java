package io.github.alessiopalomba.ghisa.model.dto;

import java.time.Instant;
import java.util.List;

/** The dashboard: totals, the weeks and how often each routine is done. Volume counts working sets only. */
public record OverviewDto(
        int workouts,
        int sets,
        double totalVolumeKg,
        double averageWorkoutsPerWeek,
        Instant lastWorkout,
        List<WeekSummaryDto> weeks,
        List<RoutineGapDto> routines) {}
