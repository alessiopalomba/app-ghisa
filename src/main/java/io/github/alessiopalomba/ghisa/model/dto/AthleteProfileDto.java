package io.github.alessiopalomba.ghisa.model.dto;

import io.github.alessiopalomba.ghisa.model.Sex;

/** The athlete profile as the screen reads and writes it (ADR 0026). Every field may be null: not answered. */
public record AthleteProfileDto(
        String goal,
        Integer birthYear,
        Sex sex,
        Integer heightCm,
        Integer trainingYears,
        Integer daysPerWeek,
        Integer minutesPerSession,
        String equipment,
        String healthNotes,
        String preferences) {

    public static final AthleteProfileDto EMPTY =
            new AthleteProfileDto(null, null, null, null, null, null, null, null, null, null);
}
