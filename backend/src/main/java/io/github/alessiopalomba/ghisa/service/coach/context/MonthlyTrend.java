package io.github.alessiopalomba.ghisa.service.coach.context;

import io.github.alessiopalomba.ghisa.model.dto.history.SetDto;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

/** Workouts, working sets and lifted volume of the last months, one line each: the long view in a few tokens. */
final class MonthlyTrend {

    private static final int MONTHS_SHOWN = 6;

    private MonthlyTrend() {}

    static String of(List<WorkoutDetailsDto> workouts, ZoneId zone) {
        if (workouts.isEmpty()) {
            return "nessun dato\n";
        }
        Map<YearMonth, List<WorkoutDetailsDto>> months = workouts.stream()
                .collect(Collectors.groupingBy(
                        w -> YearMonth.from(w.startTime().atZone(zone)), TreeMap::new, Collectors.toList()));
        return months.entrySet().stream()
                .skip(Math.max(0, months.size() - MONTHS_SHOWN))
                .map(m -> line(m.getKey(), m.getValue()))
                .collect(Collectors.joining());
    }

    private static String line(YearMonth month, List<WorkoutDetailsDto> workouts) {
        List<SetDto> sets = workouts.stream()
                .flatMap(w -> w.sets().stream())
                .filter(s -> !"warmup".equals(s.type()))
                .toList();
        double volume = sets.stream()
                .filter(s -> s.weightKg() != null && s.reps() != null)
                .mapToDouble(s -> s.weightKg() * s.reps())
                .sum();
        return month + ": " + workouts.size() + " allenamenti, " + sets.size() + " serie, volume " + Math.round(volume)
                + " kg\n";
    }
}
