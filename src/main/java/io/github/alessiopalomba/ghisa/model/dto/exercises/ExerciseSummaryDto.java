package io.github.alessiopalomba.ghisa.model.dto.exercises;

import java.time.LocalDate;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * An exercise across all workouts.
 *
 * @param bestOneRepMaxKg highest estimated 1RM (Epley, working sets of 1 to 12 reps): an estimate, not a measure
 */
public record ExerciseSummaryDto(
        String templateId,
        String title,
        @Nullable String primaryMuscleGroup,
        List<String> secondaryMuscleGroups,
        int sessions,
        double maxWeightKg,
        double bestOneRepMaxKg,
        double totalVolumeKg,
        LocalDate lastDone) {}
