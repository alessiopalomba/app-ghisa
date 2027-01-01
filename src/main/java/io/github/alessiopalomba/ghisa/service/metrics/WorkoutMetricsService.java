package io.github.alessiopalomba.ghisa.service.metrics;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.dto.history.SetDto;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailDto;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutSummaryDto;
import io.github.alessiopalomba.ghisa.model.dto.metrics.OverviewDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineGapDto;
import io.github.alessiopalomba.ghisa.model.dto.week.WeekSummaryDto;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * Workout-level metrics (ADR 0014): volume, sets, duration, frequency per week and per routine. Works on the
 * data it is given and never calls Hevy.
 */
@Service
public class WorkoutMetricsService {

    private final ZoneId zone;

    public WorkoutMetricsService(GhisaProperties properties) {
        this.zone = properties.zone();
    }

    /** Newest first. */
    public List<WorkoutSummaryDto> summaries(List<WorkoutDetailsDto> workouts) {
        return workouts.stream()
                .sorted(Comparator.comparing(WorkoutDetailsDto::startTime).reversed())
                .map(WorkoutMetricsService::summary)
                .toList();
    }

    public WorkoutDetailDto detail(List<WorkoutDetailsDto> workouts, String workoutId) {
        WorkoutDetailsDto workout = workouts.stream()
                .filter(w -> w.id().equals(workoutId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("No workout " + workoutId));
        return new WorkoutDetailDto(summary(workout), workout.sets());
    }

    public OverviewDto overview(List<WorkoutDetailsDto> workouts) {
        List<WorkoutSummaryDto> all = summaries(workouts);
        List<WeekSummaryDto> weeks = weeks(all);
        double averagePerWeek = weeks.isEmpty() ? 0 : (double) all.size() / weeks.size();
        return new OverviewDto(
                all.size(),
                all.stream().mapToInt(WorkoutSummaryDto::sets).sum(),
                all.stream().mapToDouble(WorkoutSummaryDto::volumeKg).sum(),
                averagePerWeek,
                all.isEmpty() ? null : all.getFirst().startTime(),
                weeks,
                routineGaps(all));
    }

    static WorkoutSummaryDto summary(WorkoutDetailsDto workout) {
        long minutes = workout.endTime() == null
                ? 0
                : Duration.between(workout.startTime(), workout.endTime()).toMinutes();
        long exercises =
                workout.sets().stream().map(SetDto::exerciseIndex).distinct().count();
        return new WorkoutSummaryDto(
                workout.id(),
                workout.title(),
                workout.routineId(),
                workout.startTime(),
                workout.endTime(),
                minutes,
                (int) exercises,
                workout.sets().size(),
                workout.sets().stream().mapToDouble(SetMetrics::volumeKg).sum(),
                workout.source());
    }

    /** Every week from the first to the last workout, including the empty ones, oldest first. */
    private List<WeekSummaryDto> weeks(List<WorkoutSummaryDto> summaries) {
        if (summaries.isEmpty()) {
            return List.of();
        }
        TreeMap<LocalDate, List<WorkoutSummaryDto>> byWeek = summaries.stream()
                .collect(Collectors.groupingBy(
                        s -> SetMetrics.weekStart(s.startTime(), zone), TreeMap::new, Collectors.toList()));
        LocalDate first = byWeek.firstKey();
        LocalDate last = byWeek.lastKey();
        List<WeekSummaryDto> weeks = new ArrayList<>();
        for (LocalDate week = first; !week.isAfter(last); week = week.plusWeeks(1)) {
            List<WorkoutSummaryDto> inWeek = byWeek.getOrDefault(week, List.of());
            weeks.add(new WeekSummaryDto(
                    week,
                    inWeek.size(),
                    inWeek.stream().mapToInt(WorkoutSummaryDto::sets).sum(),
                    inWeek.stream().mapToDouble(WorkoutSummaryDto::volumeKg).sum(),
                    inWeek.stream()
                            .mapToLong(WorkoutSummaryDto::durationMinutes)
                            .sum()));
        }
        return weeks;
    }

    /** Average days between consecutive sessions of the same routine; workouts outside any routine are skipped. */
    private static List<RoutineGapDto> routineGaps(List<WorkoutSummaryDto> newestFirst) {
        Map<String, List<WorkoutSummaryDto>> byRoutine = new LinkedHashMap<>();
        newestFirst.stream()
                .filter(s -> s.routineId() != null)
                .forEach(s -> byRoutine
                        .computeIfAbsent(s.routineId(), id -> new ArrayList<>())
                        .add(s));
        return byRoutine.entrySet().stream()
                .map(entry -> {
                    List<WorkoutSummaryDto> sessions = entry.getValue();
                    Double gap = sessions.size() < 2
                            ? null
                            : (double) ChronoUnit.HOURS.between(
                                            sessions.getLast().startTime(),
                                            sessions.getFirst().startTime())
                                    / 24
                                    / (sessions.size() - 1);
                    return new RoutineGapDto(entry.getKey(), sessions.getFirst().title(), sessions.size(), gap);
                })
                .toList();
    }
}
