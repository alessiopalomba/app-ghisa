package io.github.alessiopalomba.ghisa.service.coach.context;

import io.github.alessiopalomba.ghisa.model.dto.profile.BodyMeasurementDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditSetDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineExerciseDto;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/** The parts of the coach's context that are plain lists: routines, body measurements and injuries. */
final class ContextSections {

    private static final int MEASUREMENTS_SHOWN = 3;

    private ContextSections() {}

    /** The routines with the planned reps and loads of the working sets; {@code routines} gives the rest and the titles. */
    static String routines(List<RoutineDetailsDto> routines, List<RoutineEditDto> loads) {
        if (routines.isEmpty()) {
            return "nessuna scheda salvata\n";
        }
        Map<String, RoutineEditDto> byId =
                loads.stream().collect(Collectors.toMap(RoutineEditDto::id, r -> r, (a, b) -> a));
        StringBuilder text = new StringBuilder();
        for (RoutineDetailsDto routine : routines) {
            RoutineEditDto full = byId.get(routine.id());
            text.append(routine.title() == null ? "(senza nome)" : routine.title())
                    .append(": ")
                    .append(routine.exercises().stream()
                            .map(e -> planned(e, full))
                            .collect(Collectors.joining("; ")))
                    .append('\n');
        }
        return text.toString();
    }

    private static String planned(RoutineExerciseDto exercise, RoutineEditDto full) {
        String sets = full == null || exercise.index() >= full.exercises().size()
                ? ""
                : working(full.exercises().get(exercise.index()).sets());
        return exercise.title() + " " + exercise.plannedSets() + " serie" + (sets.isEmpty() ? "" : " " + sets)
                + (exercise.restSeconds() == null ? "" : ", recupero pianificato " + exercise.restSeconds() + " s");
    }

    /** "8-10 @ 80.0 kg" once when the working sets are alike, otherwise each different one. */
    private static String working(List<RoutineEditSetDto> sets) {
        return sets.stream()
                .filter(s -> !"warmup".equals(s.type()))
                .map(ContextSections::target)
                .filter(t -> !t.isEmpty())
                .distinct()
                .collect(Collectors.joining(", ", "[", "]"))
                .replace("[]", "");
    }

    private static String target(RoutineEditSetDto set) {
        String reps = set.repRangeStart() != null && set.repRangeEnd() != null
                ? set.repRangeStart() + "-" + set.repRangeEnd()
                : set.reps() != null ? String.valueOf(set.reps()) : "";
        String load = set.weightKg() == null ? "" : " @ " + set.weightKg() + " kg";
        return reps + load;
    }

    static String measurements(List<BodyMeasurementDto> measurements) {
        if (measurements.isEmpty()) {
            return "nessuna misura\n";
        }
        return measurements.stream()
                        .sorted(Comparator.comparing(BodyMeasurementDto::date).reversed())
                        .limit(MEASUREMENTS_SHOWN)
                        .map(m -> m.date() + ": "
                                + m.values().entrySet().stream()
                                        .sorted(java.util.Map.Entry.comparingByKey())
                                        .map(e -> e.getKey() + " " + e.getValue())
                                        .collect(Collectors.joining(", ")))
                        .collect(Collectors.joining("\n"))
                + "\n";
    }

    static String injuries(List<InjuryDto> injuries) {
        if (injuries.isEmpty()) {
            return "nessun infortunio registrato\n";
        }
        StringBuilder text = new StringBuilder();
        for (InjuryDto i : injuries) {
            text.append("- ")
                    .append(i.bodyArea())
                    .append(" (")
                    .append(i.kind())
                    .append(", ")
                    .append(i.status())
                    .append("), dal ")
                    .append(i.startedOn());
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
        return (i.estimateSource() == io.github.alessiopalomba.ghisa.model.profile.EstimateSource.DOCTOR
                        ? "Stima del medico: "
                        : "Stima del coach (non medica): ")
                + i.estimatedRecoveryDays() + " giorni dal " + i.estimateSetOn() + ", rientro previsto "
                + i.expectedReturnOn() + ".";
    }
}
