package io.github.alessiopalomba.ghisa.service.coach.context;

import io.github.alessiopalomba.ghisa.model.dto.plan.PlanDto;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanPhaseDto;

/** The annual plan as the coach reads it: goal, days a week and the phases, with the one being followed marked. */
final class PlanSection {

    private PlanSection() {}

    static String plan(PlanDto plan) {
        if (plan == null) {
            return "nessun piano\n";
        }
        StringBuilder text = new StringBuilder(plan.name())
                .append(", ")
                .append(plan.daysPerWeek())
                .append(" giorni a settimana");
        if (plan.goal() != null) {
            text.append(", obiettivo: ").append(plan.goal());
        }
        text.append('\n');
        for (PlanPhaseDto phase : plan.phases()) {
            text.append("- ")
                    .append(phase.name())
                    .append(" (")
                    .append(phase.kind())
                    .append(", ")
                    .append(phase.state())
                    .append("), ")
                    .append(phase.startsOn())
                    .append(" - ")
                    .append(phase.endsOn());
            if (phase.notes() != null) {
                text.append(": ").append(phase.notes());
            }
            text.append('\n');
        }
        return text.toString();
    }
}
