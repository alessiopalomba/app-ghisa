package io.github.alessiopalomba.ghisa.service.coach.context;

import io.github.alessiopalomba.ghisa.model.dto.profile.HealthDayDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.HealthSummaryDto;

/** Sleep and weight from the phone as the coach reads them (ADR 0041): nothing for who sends none. */
final class HealthSection {

    private HealthSection() {}

    static String of(HealthSummaryDto health) {
        if (health.nights().isEmpty() && health.weight() == null) {
            return "";
        }
        StringBuilder text = new StringBuilder("\n== DA SALUTE DI APPLE\n");
        HealthDayDto weight = health.weight();
        if (weight != null) {
            text.append("Ultimo peso ")
                    .append(weight.weightKg())
                    .append(" kg il ")
                    .append(weight.date())
                    .append('\n');
        }
        for (HealthDayDto night : health.nights()) {
            text.append("- notte finita il ")
                    .append(night.date())
                    .append(": ")
                    .append(night.sleepMinutes() / 60)
                    .append(" h ")
                    .append(night.sleepMinutes() % 60)
                    .append(" min di sonno\n");
        }
        return text.toString();
    }
}
