package io.github.alessiopalomba.ghisa.service.coach.context;

import io.github.alessiopalomba.ghisa.model.dto.nutrition.MacrosDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionSummaryDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionTargetsDto;

/** Nutrition as the coach reads it: a few lines, none if the user does not use it. */
final class NutritionSection {

    private NutritionSection() {}

    static String of(NutritionSummaryDto nutrition) {
        if (nutrition == null || nutrition.goal().goal() == null && nutrition.daysLogged() == 0) {
            return "";
        }
        StringBuilder text = new StringBuilder("\n== ALIMENTAZIONE (stime generali)\n");
        if (nutrition.goal().goal() != null) {
            text.append("Obiettivo: ").append(nutrition.goal().goal().goal()).append('\n');
        }
        NutritionTargetsDto t = nutrition.goal().targets();
        text.append(
                        t == null
                                ? "Target non calcolabili, mancano: "
                                        + String.join(", ", nutrition.goal().missing())
                                : "Target al giorno: " + line(t.kcal(), t.protein(), t.carbs(), t.fat()))
                .append('\n');
        MacrosDto a = nutrition.average();
        text.append(
                nutrition.daysLogged() == 0
                        ? "Diario vuoto negli ultimi 7 giorni\n"
                        : "Media dei giorni registrati (" + nutrition.daysLogged() + " degli ultimi 7): "
                                + line(a.kcal(), a.protein(), a.carbs(), a.fat()) + "\n");
        return text.toString();
    }

    private static String line(double kcal, double protein, double carbs, double fat) {
        return Math.round(kcal) + " kcal, proteine " + Math.round(protein) + " g, carboidrati " + Math.round(carbs)
                + " g, grassi " + Math.round(fat) + " g";
    }
}
