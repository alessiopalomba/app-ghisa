package io.github.alessiopalomba.ghisa.model.dto;

import io.github.alessiopalomba.ghisa.model.Sex;
import org.jspecify.annotations.Nullable;

/** The athlete profile as the screen reads and writes it (ADR 0026). Every field may be null: not answered. */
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
        @Nullable String preferences) {

    public static final AthleteProfileDto EMPTY =
            new AthleteProfileDto(null, null, null, null, null, null, null, null, null, null);
}
