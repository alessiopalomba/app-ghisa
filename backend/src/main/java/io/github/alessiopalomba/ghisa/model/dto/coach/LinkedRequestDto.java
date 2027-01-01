package io.github.alessiopalomba.ghisa.model.dto.coach;

import io.github.alessiopalomba.ghisa.model.coach.LinkedKind;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionGoalDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.AthleteProfileDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.DayTimesDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionDto;
import io.github.alessiopalomba.ghisa.model.profile.InjuryStatus;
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
        @Nullable List<String> injuryMuscles) {}
