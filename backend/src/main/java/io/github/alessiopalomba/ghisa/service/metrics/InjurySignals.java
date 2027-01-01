package io.github.alessiopalomba.ghisa.service.metrics;

import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseSummaryDto;
import io.github.alessiopalomba.ghisa.model.dto.metrics.SignalDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryDto;
import io.github.alessiopalomba.ghisa.model.metrics.SignalLevel;
import io.github.alessiopalomba.ghisa.model.profile.EstimateSource;
import io.github.alessiopalomba.ghisa.model.profile.InjuryStatus;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/**
 * Signals about injuries that are not over: where they stand, when the estimate says the user is back, and which
 * recent exercises work the injured muscles. Never a diagnosis: the doctor decides.
 */
final class InjurySignals {

    private static final int MAX_EXERCISES_LISTED = 5;

    private InjurySignals() {}

    static List<SignalDto> of(List<InjuryDto> open, List<ExerciseSummaryDto> recentExercises) {
        List<SignalDto> signals = new ArrayList<>();
        for (InjuryDto injury : open) {
            signals.add(status(injury));
            List<String> affected = recentExercises.stream()
                    .filter(e -> e.primaryMuscleGroup() != null
                            && injury.muscleGroups().contains(e.primaryMuscleGroup()))
                    .map(ExerciseSummaryDto::title)
                    .toList();
            if (!affected.isEmpty()) {
                signals.add(new SignalDto(
                        "INJURY_EXERCISES",
                        SignalLevel.WARN,
                        "Esercizi che lavorano la zona: " + injury.bodyArea(),
                        String.join(", ", affected.subList(0, Math.min(affected.size(), MAX_EXERCISES_LISTED)))
                                + ". Chiedi al medico se e come farli.",
                        null));
            }
        }
        return signals;
    }

    static Set<String> injuredMuscles(List<InjuryDto> open) {
        return open.stream().flatMap(i -> i.muscleGroups().stream()).collect(java.util.stream.Collectors.toSet());
    }

    private static SignalDto status(InjuryDto injury) {
        String state = injury.status() == InjuryStatus.ACTIVE ? "in corso" : "in recupero";
        StringBuilder detail = new StringBuilder();
        if (injury.currentCondition() != null) {
            detail.append(injury.currentCondition()).append(" ");
        }
        boolean overdue = injury.daysLeft() != null && injury.daysLeft() < 0;
        if (injury.estimatedRecoveryDays() == null) {
            detail.append("Nessuna stima dei tempi: chiedila al medico o al coach.");
        } else {
            String who = injury.estimateSource() == EstimateSource.DOCTOR
                    ? "Stima del medico"
                    : "Stima del coach, non medica";
            detail.append(who)
                    .append(": ")
                    .append(injury.estimatedRecoveryDays())
                    .append(" giorni dal ")
                    .append(SignalText.day(injury.estimateSetOn()))
                    .append(", rientro previsto il ")
                    .append(SignalText.day(injury.expectedReturnOn()));
            detail.append(
                    overdue
                            ? ". La data prevista è passata da " + (-injury.daysLeft())
                                    + " giorni: fai il punto con il medico."
                            : " (tra " + injury.daysLeft() + " giorni).");
        }
        return new SignalDto(
                "INJURY",
                overdue ? SignalLevel.WARN : SignalLevel.INFO,
                "Infortunio " + state + ": " + injury.bodyArea(),
                detail.toString().strip(),
                null);
    }
}
