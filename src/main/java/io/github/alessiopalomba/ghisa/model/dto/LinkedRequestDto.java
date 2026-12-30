package io.github.alessiopalomba.ghisa.model.dto;

import io.github.alessiopalomba.ghisa.model.InjuryStatus;
import io.github.alessiopalomba.ghisa.model.LinkedKind;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * What was saved and how it was before; only the fields of its {@code kind} are read. {@code injuryStatus} is
 * {@code null} for a new injury. The values "before" only decide what is proposed: what gets written is worked out
 * from the stored data.
 */
public record LinkedRequestDto(
        LinkedKind kind,
        @Nullable AthleteProfileDto profile,
        @Nullable NutritionGoalDto goal,
        @Nullable List<SessionDto> sessions,
        @Nullable DayTimesDto dayTimes,
        @Nullable String injuryId,
        @Nullable InjuryStatus injuryStatus,
        @Nullable List<String> injuryMuscles,
        @Nullable String routineId) {}
