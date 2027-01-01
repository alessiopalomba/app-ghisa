package io.github.alessiopalomba.ghisa.service.metrics;

import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutSummaryDto;
import io.github.alessiopalomba.ghisa.service.coach.context.ChatContextService;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;

/** One workout next to the previous times of the same routine, as the coach reads it. */
public final class WorkoutComparison {

    static final int PREVIOUS_SHOWN = 3;

    private WorkoutComparison() {}

    public static String of(List<WorkoutDetailsDto> workouts, String id, ZoneId zone) {
        WorkoutDetailsDto workout = workouts.stream()
                .filter(w -> w.id().equals(id))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("No workout " + id));
        List<WorkoutDetailsDto> previous = workouts.stream()
                .filter(w -> workout.routineId() != null
                        && workout.routineId().equals(w.routineId())
                        && w.startTime().isBefore(workout.startTime()))
                .sorted(Comparator.comparing(WorkoutDetailsDto::startTime).reversed())
                .limit(PREVIOUS_SHOWN)
                .toList();
        StringBuilder text = new StringBuilder("== QUESTO ALLENAMENTO\n").append(line(workout, zone));
        text.append("== LE VOLTE PRECEDENTI DELLA STESSA SCHEDA (dalla più recente)\n");
        if (previous.isEmpty()) {
            return text.append("nessuna: non c'è un confronto\n").toString();
        }
        previous.forEach(w -> text.append(line(w, zone)));
        WorkoutSummaryDto now = WorkoutMetricsService.summary(workout);
        WorkoutSummaryDto last = WorkoutMetricsService.summary(previous.getFirst());
        return text.append("Rispetto all'ultima volta: volume ")
                .append(signed(Math.round(now.volumeKg() - last.volumeKg())))
                .append(" kg, serie ")
                .append(signed(now.sets() - last.sets()))
                .append('\n')
                .toString();
    }

    private static String signed(long difference) {
        return difference > 0 ? "+" + difference : String.valueOf(difference);
    }

    private static String line(WorkoutDetailsDto workout, ZoneId zone) {
        WorkoutSummaryDto summary = WorkoutMetricsService.summary(workout);
        return workout.startTime().atZone(zone).toLocalDate()
                + (workout.title() == null ? "" : " " + workout.title())
                + ", " + summary.durationMinutes() + " min, volume " + Math.round(summary.volumeKg()) + " kg: "
                + ChatContextService.byExercise(workout.sets()) + "\n";
    }
}
