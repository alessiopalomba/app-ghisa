package io.github.alessiopalomba.ghisa.service.metrics;

import io.github.alessiopalomba.ghisa.model.dto.metrics.SignalDto;
import io.github.alessiopalomba.ghisa.model.dto.plan.PhaseState;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanDto;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanPhaseDto;
import io.github.alessiopalomba.ghisa.model.metrics.SignalLevel;
import io.github.alessiopalomba.ghisa.model.plan.PlanStatus;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/** Signals about the plan: a phase about to end, one that has no routines yet, a plan that is over (ADR 0020). */
final class PlanSignals {

    static final int WARN_DAYS_BEFORE_END = 7;

    private PlanSignals() {}

    static List<SignalDto> of(PlanDto plan, LocalDate today) {
        List<SignalDto> signals = new ArrayList<>();
        if (plan == null || plan.status() != PlanStatus.ACTIVE) {
            return signals;
        }
        PlanPhaseDto current = plan.phases().stream()
                .filter(p -> p.state() == PhaseState.CURRENT || p.state() == PhaseState.DUE)
                .findFirst()
                .orElse(null);
        PlanPhaseDto upcoming = plan.phases().stream()
                .filter(p -> p.state() == PhaseState.UPCOMING)
                .findFirst()
                .orElse(null);
        if (current == null && upcoming != null && !today.isBefore(plan.startsOn())) {
            signals.add(new SignalDto(
                    "PHASE_STARTING",
                    SignalLevel.INFO,
                    "La fase «" + upcoming.name() + "» parte il " + upcoming.startsOn(),
                    upcoming.routineIds().isEmpty()
                            ? "Non ha ancora schede: creale da «Piano»."
                            : "Le schede sono pronte.",
                    null));
            return signals;
        }
        if (current == null) {
            if (today.isBefore(plan.startsOn())) {
                signals.add(new SignalDto(
                        "PLAN_NOT_STARTED",
                        SignalLevel.INFO,
                        "Il piano inizia il " + plan.startsOn(),
                        "«" + plan.name() + "» parte tra "
                                + java.time.temporal.ChronoUnit.DAYS.between(today, plan.startsOn()) + " giorni.",
                        null));
            } else {
                signals.add(new SignalDto(
                        "PLAN_ENDED",
                        SignalLevel.WARN,
                        "Il piano è finito",
                        "«" + plan.name() + "» è finito il " + plan.endsOn() + ": fai il punto e crea il prossimo.",
                        null));
            }
            return signals;
        }
        if (current.state() == PhaseState.DUE) {
            PlanPhaseDto next = plan.phases().stream()
                    .filter(p -> p.position() == current.position() + 1)
                    .findFirst()
                    .orElse(null);
            signals.add(
                    next != null
                            ? new SignalDto(
                                    "PHASE_DUE",
                                    SignalLevel.WARN,
                                    "La fase «" + current.name() + "» è finita secondo le date",
                                    "Passi a «" + next.name() + "»? Le sue schede vanno in archivio.",
                                    null)
                            : new SignalDto(
                                    "PLAN_DUE",
                                    SignalLevel.WARN,
                                    "L'ultima fase «" + current.name() + "» è finita secondo le date",
                                    "Concludi il piano e crea il prossimo.",
                                    null));
            return signals;
        }
        if (current.routineIds().isEmpty()) {
            signals.add(new SignalDto(
                    "PHASE_NO_ROUTINES",
                    SignalLevel.WARN,
                    "La fase «" + current.name() + "» non ha ancora schede",
                    "È iniziata il " + current.startsOn() + ": creane le schede da «Piano».",
                    null));
        }
        if (current.daysLeft() <= WARN_DAYS_BEFORE_END) {
            PlanPhaseDto next = plan.phases().stream()
                    .filter(p -> p.position() == current.position() + 1)
                    .findFirst()
                    .orElse(null);
            String when = current.daysLeft() == 0 ? "finisce oggi" : "finisce tra " + current.daysLeft() + " giorni";
            if (next != null) {
                signals.add(new SignalDto(
                        "PHASE_ENDING",
                        SignalLevel.WARN,
                        "La fase «" + current.name() + "» " + when,
                        "Poi viene «" + next.name() + "» (" + next.weeks() + " settimane): prepara le nuove schede.",
                        null));
            } else {
                signals.add(new SignalDto(
                        "PLAN_ENDING",
                        SignalLevel.WARN,
                        "L'ultima fase «" + current.name() + "» " + when,
                        "Dopo il piano è finito: fai il punto e crea il prossimo.",
                        null));
            }
        }
        return signals;
    }
}
