package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.model.dto.BodyMeasurementDto;
import io.github.alessiopalomba.ghisa.model.dto.InjuryDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineExerciseDto;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;

/** The parts of the coach's context that are plain lists: routines, body measurements and injuries. */
final class ContextSections {

    private static final int MEASUREMENTS_SHOWN = 3;

    private ContextSections() {
    }

    static String routines(List<RoutineDetailsDto> routines) {
        if (routines.isEmpty()) {
            return "nessuna scheda salvata\n";
        }
        StringBuilder text = new StringBuilder();
        for (RoutineDetailsDto routine : routines) {
            text.append(routine.title() == null ? "(senza nome)" : routine.title()).append(": ")
                    .append(routine.exercises().stream().map(ContextSections::planned).collect(Collectors.joining("; ")))
                    .append('\n');
        }
        return text.toString();
    }

    private static String planned(RoutineExerciseDto exercise) {
        return exercise.title() + " " + exercise.plannedSets() + " serie"
                + (exercise.restSeconds() == null ? "" : ", recupero pianificato " + exercise.restSeconds() + " s");
    }

    static String measurements(List<BodyMeasurementDto> measurements) {
        if (measurements.isEmpty()) {
            return "nessuna misura\n";
        }
        return measurements.stream().sorted(Comparator.comparing(BodyMeasurementDto::date).reversed())
                .limit(MEASUREMENTS_SHOWN)
                .map(m -> m.date() + ": " + m.values().entrySet().stream().sorted(java.util.Map.Entry.comparingByKey())
                        .map(e -> e.getKey() + " " + e.getValue()).collect(Collectors.joining(", ")))
                .collect(Collectors.joining("\n")) + "\n";
    }

    static String injuries(List<InjuryDto> injuries) {
        if (injuries.isEmpty()) {
            return "nessun infortunio registrato\n";
        }
        StringBuilder text = new StringBuilder();
        for (InjuryDto i : injuries) {
            text.append("- ").append(i.bodyArea()).append(" (").append(i.kind()).append(", ").append(i.status())
                    .append("), dal ").append(i.startedOn());
            if (!i.muscleGroups().isEmpty()) {
                text.append(", muscoli: ").append(String.join("/", i.muscleGroups()));
            }
            if (i.description() != null) {
                text.append(". Cos'è successo: ").append(i.description());
            }
            if (i.currentCondition() != null) {
                text.append(". Come sta ora: ").append(i.currentCondition());
            }
            text.append(". ").append(estimate(i)).append('\n');
        }
        return text.toString();
    }

    private static String estimate(InjuryDto i) {
        if (i.estimatedRecoveryDays() == null) {
            return "Nessuna stima dei tempi.";
        }
        return (i.estimateSource() == io.github.alessiopalomba.ghisa.model.EstimateSource.DOCTOR ? "Stima del medico: " : "Stima di Claude (non medica): ")
                + i.estimatedRecoveryDays() + " giorni dal " + i.estimateSetOn() + ", rientro previsto " + i.expectedReturnOn() + ".";
    }
}
