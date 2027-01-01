package io.github.alessiopalomba.ghisa.service.metrics;

import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.metrics.OverviewDto;
import io.github.alessiopalomba.ghisa.model.dto.metrics.SignalDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineGapDto;
import io.github.alessiopalomba.ghisa.model.dto.week.WeekSummaryDto;
import io.github.alessiopalomba.ghisa.model.metrics.SignalLevel;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Signals about how often the user trains: stopped for long, a routine left behind, a week with far less volume.
 * The thresholds are Claude's hypotheses (ADR 0017), to be tuned on more data.
 */
final class ActivitySignals {

    static final int MIN_WORKOUTS = 3;
    static final int STOPPED_AFTER_DAYS = 14;
    static final double ROUTINE_LATE_FACTOR = 1.5;
    static final double VOLUME_DROP_BELOW = 0.7;
    private static final int WEEKS_FOR_VOLUME_DROP = 4;

    private ActivitySignals() {}

    static List<SignalDto> of(
            List<WorkoutDetailsDto> workouts, OverviewDto overview, LocalDate today, ZoneId zone, boolean injured) {
        List<SignalDto> signals = new ArrayList<>();
        if (workouts.isEmpty()) {
            signals.add(new SignalDto(
                    "NO_DATA",
                    SignalLevel.INFO,
                    "Nessun allenamento ancora",
                    "Appena hai degli allenamenti, qui compare il riepilogo.",
                    null));
            return signals;
        }
        if (workouts.size() < MIN_WORKOUTS) {
            signals.add(new SignalDto(
                    "INSUFFICIENT_DATA",
                    SignalLevel.INFO,
                    "Dati ancora pochi",
                    "Servono almeno " + MIN_WORKOUTS + " allenamenti per dare indicazioni sensate: ne ho "
                            + workouts.size() + ".",
                    null));
            return signals;
        }
        LocalDate last = lastDay(workouts, zone);
        long sinceLast = ChronoUnit.DAYS.between(last, today);
        boolean stopped = sinceLast > STOPPED_AFTER_DAYS;
        if (stopped && !injured) {
            signals.add(new SignalDto(
                    "INACTIVE",
                    SignalLevel.WARN,
                    "Fermo da " + sinceLast + " giorni",
                    "L'ultimo allenamento è del " + SignalText.day(last) + ". Di solito ti alleni circa "
                            + String.format(java.util.Locale.ITALIAN, "%.1f", overview.averageWorkoutsPerWeek())
                            + " volte a settimana: riparti con una seduta leggera.",
                    null));
        }
        if (!stopped && !injured) {
            signals.addAll(lateRoutines(workouts, overview.routines(), today, zone));
        }
        volumeDrop(overview.weeks()).ifPresent(signals::add);
        return signals;
    }

    static LocalDate lastDay(List<WorkoutDetailsDto> workouts, ZoneId zone) {
        return workouts.stream()
                .map(w -> w.startTime().atZone(zone).toLocalDate())
                .max(LocalDate::compareTo)
                .orElseThrow();
    }

    private static List<SignalDto> lateRoutines(
            List<WorkoutDetailsDto> workouts, List<RoutineGapDto> routines, LocalDate today, ZoneId zone) {
        Map<String, LocalDate> lastByRoutine = workouts.stream()
                .filter(w -> w.routineId() != null)
                .collect(Collectors.toMap(
                        WorkoutDetailsDto::routineId,
                        w -> w.startTime().atZone(zone).toLocalDate(),
                        (a, b) -> a.isAfter(b) ? a : b));
        List<SignalDto> signals = new ArrayList<>();
        for (RoutineGapDto routine : routines) {
            LocalDate last = lastByRoutine.get(routine.routineId());
            if (last == null || routine.averageGapDays() == null) {
                continue;
            }
            long since = ChronoUnit.DAYS.between(last, today);
            if (since > routine.averageGapDays() * ROUTINE_LATE_FACTOR) {
                signals.add(new SignalDto(
                        "ROUTINE_LATE",
                        SignalLevel.WARN,
                        "Scheda in ritardo: " + (routine.title() == null ? "senza nome" : routine.title()),
                        "Ultima volta il " + SignalText.day(last) + " (" + since + " giorni fa); di solito la fai ogni "
                                + Math.round(routine.averageGapDays()) + " giorni.",
                        null));
            }
        }
        return signals;
    }

    private static java.util.Optional<SignalDto> volumeDrop(List<WeekSummaryDto> weeks) {
        if (weeks.size() < WEEKS_FOR_VOLUME_DROP) {
            return java.util.Optional.empty();
        }
        WeekSummaryDto latest = weeks.getLast();
        double average = weeks.subList(weeks.size() - WEEKS_FOR_VOLUME_DROP, weeks.size() - 1).stream()
                .mapToDouble(WeekSummaryDto::volumeKg)
                .average()
                .orElse(0);
        if (average <= 0 || latest.volumeKg() >= average * VOLUME_DROP_BELOW) {
            return java.util.Optional.empty();
        }
        long percent = Math.round((1 - latest.volumeKg() / average) * 100);
        return java.util.Optional.of(new SignalDto(
                "VOLUME_DROP",
                SignalLevel.WARN,
                "Volume in calo",
                "La settimana del " + SignalText.day(latest.weekStart()) + " ha il " + percent
                        + "% di volume in meno della media delle tre precedenti.",
                null));
    }
}
