package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.model.dto.MealPrefsDto;

/** Allergies and food preferences as the coach reads them; none until the user has answered. */
final class MealPrefsSection {

    private MealPrefsSection() {}

    static String of(MealPrefsDto prefs) {
        if (prefs == null) {
            return "";
        }
        StringBuilder text = new StringBuilder("\n== CIBO: ALLERGIE (da rispettare sempre) E PREFERENZE\n");
        text.append("Allergie e intolleranze: ").append(value(prefs.allergies()));
        text.append("\nDa evitare: ").append(value(prefs.avoid()));
        return text.append("\nTempo per cucinare: ")
                .append(prefs.cookingMinutes())
                .append(" minuti\n")
                .toString();
    }

    private static String value(String text) {
        return text.isBlank() ? "nessuna" : text.replaceAll("\\s+", " ");
    }
}
