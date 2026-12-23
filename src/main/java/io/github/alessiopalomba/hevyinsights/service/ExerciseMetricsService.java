package io.github.alessiopalomba.hevyinsights.service;

import io.github.alessiopalomba.hevyinsights.config.HevyInsightsProperties;
import io.github.alessiopalomba.hevyinsights.exception.ResourceNotFoundException;
import io.github.alessiopalomba.hevyinsights.model.dto.ExerciseDetailDto;
import io.github.alessiopalomba.hevyinsights.model.dto.ExercisePointDto;
import io.github.alessiopalomba.hevyinsights.model.dto.ExerciseSummaryDto;
import io.github.alessiopalomba.hevyinsights.model.dto.ExerciseTemplateDto;
import io.github.alessiopalomba.hevyinsights.model.dto.RoutineDetailsDto;
import io.github.alessiopalomba.hevyinsights.model.dto.RoutineExerciseDto;
import io.github.alessiopalomba.hevyinsights.model.dto.SetDto;
import io.github.alessiopalomba.hevyinsights.model.dto.WorkoutDetailsDto;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * Per-exercise metrics (ADR 0014): heaviest weight, estimated 1RM, volume, sessions and the progress over time.
 * Exercises are told apart by Hevy's template id, not by name. Works on the data it is given.
 */
@Service
public class ExerciseMetricsService {

    private final ZoneId zone;

    public ExerciseMetricsService(HevyInsightsProperties properties) {
        this.zone = properties.zone();
    }

    /** Most recently done first. */
    public List<ExerciseSummaryDto> summaries(List<WorkoutDetailsDto> workouts, List<ExerciseTemplateDto> templates) {
        Map<String, ExerciseTemplateDto> byId = templatesById(templates);
        return templateIds(workouts).stream()
                .map(id -> summary(id, history(id, workouts), titleOf(id, workouts, byId), byId.get(id)))
                .sorted(Comparator.comparing(ExerciseSummaryDto::lastDone).reversed()
                        .thenComparing(ExerciseSummaryDto::title))
                .toList();
    }

    public ExerciseDetailDto detail(String templateId, List<WorkoutDetailsDto> workouts,
            List<ExerciseTemplateDto> templates, List<RoutineDetailsDto> routines) {
        List<ExercisePointDto> history = history(templateId, workouts);
        if (history.isEmpty()) {
            throw new ResourceNotFoundException("No exercise " + templateId + " in any workout");
        }
        Map<String, ExerciseTemplateDto> byId = templatesById(templates);
        Integer plannedRest = routines.stream().flatMap(routine -> routine.exercises().stream())
                .filter(exercise -> templateId.equals(exercise.templateId()))
                .map(RoutineExerciseDto::restSeconds).filter(Objects::nonNull).findFirst().orElse(null);
        return new ExerciseDetailDto(summary(templateId, history, titleOf(templateId, workouts, byId),
                byId.get(templateId)), history, plannedRest);
    }

    private static Map<String, ExerciseTemplateDto> templatesById(List<ExerciseTemplateDto> templates) {
        return templates.stream().collect(Collectors.toMap(ExerciseTemplateDto::id, Function.identity(),
                (first, second) -> first));
    }

    private static List<String> templateIds(List<WorkoutDetailsDto> workouts) {
        return workouts.stream().flatMap(w -> w.sets().stream()).map(SetDto::templateId).filter(Objects::nonNull)
                .distinct().toList();
    }

    /** The name Hevy's template gives, else the name written in the workouts. */
    private static String titleOf(String templateId, List<WorkoutDetailsDto> workouts,
            Map<String, ExerciseTemplateDto> templates) {
        ExerciseTemplateDto template = templates.get(templateId);
        if (template != null && template.title() != null) {
            return template.title();
        }
        return workouts.stream().flatMap(w -> w.sets().stream()).filter(s -> templateId.equals(s.templateId()))
                .map(SetDto::exerciseTitle).filter(Objects::nonNull).findFirst().orElse(templateId);
    }

    /** One point per workout that contains the exercise, oldest first. */
    private List<ExercisePointDto> history(String templateId, List<WorkoutDetailsDto> workouts) {
        return workouts.stream().sorted(Comparator.comparing(WorkoutDetailsDto::startTime))
                .map(workout -> point(templateId, workout)).filter(Objects::nonNull).toList();
    }

    private ExercisePointDto point(String templateId, WorkoutDetailsDto workout) {
        List<SetDto> sets = workout.sets().stream().filter(s -> templateId.equals(s.templateId())).toList();
        if (sets.isEmpty()) {
            return null;
        }
        return new ExercisePointDto(workout.startTime().atZone(zone).toLocalDate(), workout.id(),
                sets.stream().mapToDouble(SetMetrics::maxWeightKg).max().orElse(0),
                sets.stream().mapToDouble(SetMetrics::oneRepMaxKg).max().orElse(0),
                sets.stream().mapToDouble(SetMetrics::volumeKg).sum(),
                (int) sets.stream().filter(SetMetrics::isWorking).count());
    }

    private static ExerciseSummaryDto summary(String templateId, List<ExercisePointDto> history, String title,
            ExerciseTemplateDto template) {
        LocalDate last = history.getLast().date();
        return new ExerciseSummaryDto(templateId, title, template == null ? null : template.primaryMuscleGroup(),
                template == null ? List.of() : template.secondaryMuscleGroups(), history.size(),
                history.stream().mapToDouble(ExercisePointDto::maxWeightKg).max().orElse(0),
                history.stream().mapToDouble(ExercisePointDto::oneRepMaxKg).max().orElse(0),
                history.stream().mapToDouble(ExercisePointDto::volumeKg).sum(), last);
    }
}