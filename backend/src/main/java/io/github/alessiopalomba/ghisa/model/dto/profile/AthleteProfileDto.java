package io.github.alessiopalomba.ghisa.model.dto.profile;

import io.github.alessiopalomba.ghisa.model.profile.Sex;
import java.time.LocalTime;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * The athlete profile as the screen reads and writes it (ADR 0026, ADR 0037). Every field may be null: not answered.
 * {@code trainingWeekdays}: 1 = Monday to 7; runs do not count.
 */
public record AthleteProfileDto(
        @Nullable String goal,
        @Nullable Integer birthYear,
        @Nullable Sex sex,
        @Nullable Integer heightCm,
        @Nullable Integer trainingYears,
        @Nullable Integer daysPerWeek,
        @Nullable Integer minutesPerSession,
        @Nullable String equipment,
        @Nullable String healthNotes,
        @Nullable String preferences,
        @Nullable List<Integer> trainingWeekdays,
        @Nullable LocalTime trainingTime,
        @Nullable String allergies,
        @Nullable String kitchen,
        @Nullable String budget,
        @Nullable String foodTastes) {

    public static final AthleteProfileDto EMPTY = new AthleteProfileDto(
            null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null);
}
