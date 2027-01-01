package io.github.alessiopalomba.ghisa.service.coach.context;

import io.github.alessiopalomba.ghisa.model.dto.profile.AthleteProfileDto;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.TextStyle;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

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
        line(text, "Giorni di allenamento (corse escluse)", weekdays(profile.trainingWeekdays()));
        line(text, "Ora di inizio abituale", profile.trainingTime());
        line(text, "Minuti per seduta", profile.minutesPerSession());
        line(text, "Attrezzatura", profile.equipment());
        line(text, "Salute", profile.healthNotes());
        line(text, "Preferenze", profile.preferences());
        line(text, "Allergie", profile.allergies());
        line(text, "Cucina", profile.kitchen());
        line(text, "Budget per la spesa", profile.budget());
        line(text, "Gusti a tavola", profile.foodTastes());
        return text.isEmpty() ? "non compilato\n" : text.toString();
    }

    private static String weekdays(List<Integer> days) {
        return days == null
                ? null
                : days.stream()
                        .map(d -> DayOfWeek.of(d).getDisplayName(TextStyle.SHORT, Locale.ITALIAN))
                        .collect(Collectors.joining(", "));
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
