package io.github.alessiopalomba.ghisa.service.metrics;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseDetailDto;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseSummaryDto;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.metrics.MuscleVolumeDto;
import io.github.alessiopalomba.ghisa.model.dto.metrics.OverviewDto;
import io.github.alessiopalomba.ghisa.model.dto.metrics.SignalDto;
import io.github.alessiopalomba.ghisa.model.dto.metrics.SummaryDto;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryDto;
import io.github.alessiopalomba.ghisa.model.metrics.SignalLevel;
import io.github.alessiopalomba.ghisa.model.profile.InjuryStatus;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;

/**
 * The summary shown when the app opens (ADR 0017): where the user stands and what to look at, from fixed rules
 * on the data it is given. Claude explains and advises in the chat; it does not decide what appears here.
 */
@Service
public class SummaryService {

    private static final int RECENT_DAYS = 28;

    private final WorkoutMetricsService workoutMetrics;
    private final ExerciseMetricsService exerciseMetrics;
    private final MuscleMetricsService muscleMetrics;
    private final ZoneId zone;

    public SummaryService(
            WorkoutMetricsService workoutMetrics,
            ExerciseMetricsService exerciseMetrics,
            MuscleMetricsService muscleMetrics,
            GhisaProperties properties) {
        this.workoutMetrics = workoutMetrics;
        this.exerciseMetrics = exerciseMetrics;
        this.muscleMetrics = muscleMetrics;
        this.zone = properties.zone();
    }

    /** Problems first (WARN), then plain information, then good news. */
    public SummaryDto summary(
            List<WorkoutDetailsDto> workouts,
            List<ExerciseTemplateDto> templates,
            List<InjuryDto> injuries,
            LocalDate today) {
        return summary(workouts, templates, injuries, today, null);
    }

    /** Same, with the plan the user follows ({@code null} when there is none). */
    public SummaryDto summary(
            List<WorkoutDetailsDto> workouts,
            List<ExerciseTemplateDto> templates,
            List<InjuryDto> injuries,
            LocalDate today,
            PlanDto plan) {
        List<InjuryDto> open = injuries.stream()
                .filter(i -> i.status() != InjuryStatus.RESOLVED)
                .toList();
        OverviewDto overview = workoutMetrics.overview(workouts);
        List<SignalDto> signals = new ArrayList<>(ActivitySignals.of(workouts, overview, today, zone, !open.isEmpty()));
        LocalDate last = workouts.isEmpty() ? null : ActivitySignals.lastDay(workouts, zone);
        if (workouts.size() >= ActivitySignals.MIN_WORKOUTS) {
            List<ExerciseSummaryDto> exercises = exerciseMetrics.summaries(workouts, templates);
            List<ExerciseSummaryDto> recent = exercises.stream()
                    .filter(e -> !e.lastDone().isBefore(last.minusDays(RECENT_DAYS - 1L)))
                    .toList();
            List<MuscleVolumeDto> weekly = muscleMetrics.weekly(workouts, templates);
            Set<String> injured = InjurySignals.injuredMuscles(open);
            signals.addAll(ProgressSignals.of(details(exercises, workouts, templates), injured));
            BalanceSignals.of(weekly).ifPresent(signals::add);
            signals.addAll(InjurySignals.of(open, recent));
        } else {
            signals.addAll(InjurySignals.of(open, List.of()));
        }
        signals.addAll(PlanSignals.of(plan, today));
        signals.sort(Comparator.comparing((SignalDto s) -> order(s.level())));
        return new SummaryDto(today, last, last == null ? null : (int) ChronoUnit.DAYS.between(last, today), signals);
    }

    private List<ExerciseDetailDto> details(
            List<ExerciseSummaryDto> exercises, List<WorkoutDetailsDto> workouts, List<ExerciseTemplateDto> templates) {
        return exercises.stream()
                .filter(e -> e.sessions() >= 2)
                .map(e -> exerciseMetrics.detail(e.templateId(), workouts, templates, List.of()))
                .toList();
    }

    private static int order(SignalLevel level) {
        return switch (level) {
            case WARN -> 0;
            case INFO -> 1;
            case GOOD -> 2;
        };
    }
}
