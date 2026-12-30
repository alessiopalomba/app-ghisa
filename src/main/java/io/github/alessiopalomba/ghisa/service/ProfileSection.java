package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.model.dto.AthleteProfileDto;
import java.time.LocalDate;

/** The athlete profile as the coach reads it: only what was answered, one line each. */
final class ProfileSection {

    private ProfileSection() {}

    static String of(AthleteProfileDto profile, LocalDate today) {
        StringBuilder text = new StringBuilder();
        line(text, "Obiettivo", profile.goal());
        line(text, "Età", profile.birthYear() == null ? null : "circa " + (today.getYear() - profile.birthYear()));
        line(text, "Sesso", profile.sex());
        line(text, "Altezza in cm", profile.heightCm());
        line(text, "Anni di allenamento", profile.trainingYears());
        line(text, "Giorni disponibili a settimana", profile.daysPerWeek());
        line(text, "Minuti per seduta", profile.minutesPerSession());
        line(text, "Attrezzatura", profile.equipment());
        line(text, "Salute", profile.healthNotes());
        line(text, "Preferenze", profile.preferences());
        return text.isEmpty() ? "non compilato\n" : text.toString();
    }

    /** Line breaks are flattened, so that a written answer cannot look like another section. */
    private static void line(StringBuilder text, String label, Object value) {
        if (value != null) {
            text.append(label)
                    .append(": ")
                    .append(value.toString().replaceAll("\\s+", " "))
                    .append('\n');
        }
    }
}
