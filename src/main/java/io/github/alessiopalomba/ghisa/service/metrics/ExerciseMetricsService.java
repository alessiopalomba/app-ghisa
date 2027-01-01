package io.github.alessiopalomba.ghisa.service.metrics;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseDetailDto;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExercisePointDto;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseSummaryDto;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.history.LastSetsDto;
import io.github.alessiopalomba.ghisa.model.dto.history.SetDto;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineExerciseDto;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.LinkedHashMap;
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

    public ExerciseMetricsService(GhisaProperties properties) {
        this.zone = properties.zone();
    }

    /** Most recently done first. */
    public List<ExerciseSummaryDto> summaries(List<WorkoutDetailsDto> workouts, List<ExerciseTemplateDto> templates) {
        Map<String, ExerciseTemplateDto> byId = templatesById(templates);
        return templateIds(workouts).stream()
                .map(id -> summary(id, history(id, workouts), titleOf(id, workouts, byId), byId.get(id)))
                .sorted(Comparator.comparing(ExerciseSummaryDto::lastDone)
                        .reversed()
                        .thenComparing(ExerciseSummaryDto::title))
                .toList();
    }

    public ExerciseDetailDto detail(
            String templateId,
            List<WorkoutDetailsDto> workouts,
            List<ExerciseTemplateDto> templates,
            List<RoutineDetailsDto> routines) {
        List<ExercisePointDto> history = history(templateId, workouts);
        if (history.isEmpty()) {
            throw new ResourceNotFoundException("No exercise " + templateId + " in any workout");
        }
        Map<String, ExerciseTemplateDto> byId = templatesById(templates);
        Integer plannedRest = routines.stream()
                .flatMap(routine -> routine.exercises().stream())
                .filter(exercise -> templateId.equals(exercise.templateId()))
                .map(RoutineExerciseDto::restSeconds)
                .filter(Objects::nonNull)
                .findFirst()
                .orElse(null);
        return new ExerciseDetailDto(
                summary(templateId, history, titleOf(templateId, workouts, byId), byId.get(templateId)),
                history,
                plannedRest);
    }

    /** For each exercise, its sets in the latest workout that has it, whatever the routine. Latest done first. */
    public List<LastSetsDto> lastSets(List<WorkoutDetailsDto> workouts) {
        Map<String, LastSetsDto> byTemplate = new LinkedHashMap<>();
        workouts.stream()
                .sorted(Comparator.comparing(WorkoutDetailsDto::startTime).reversed())
                .forEach(workout -> workout.sets().stream()
                        .filter(s -> s.templateId() != null)
                        .collect(Collectors.groupingBy(SetDto::templateId, LinkedHashMap::new, Collectors.toList()))
                        .forEach((templateId, sets) -> byTemplate.putIfAbsent(
                                templateId, new LastSetsDto(templateId, workout.id(), workout.startTime(), sets))));
        return List.copyOf(byTemplate.values());
    }

    private static Map<String, ExerciseTemplateDto> templatesById(List<ExerciseTemplateDto> templates) {
        return templates.stream()
                .collect(Collectors.toMap(ExerciseTemplateDto::id, Function.identity(), (first, second) -> first));
    }

    private static List<String> templateIds(List<WorkoutDetailsDto> workouts) {
        return workouts.stream()
                .flatMap(w -> w.sets().stream())
                .map(SetDto::templateId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
    }

    /** The name Hevy's template gives, else the name written in the workouts. */
    private static String titleOf(
            String templateId, List<WorkoutDetailsDto> workouts, Map<String, ExerciseTemplateDto> templates) {
        ExerciseTemplateDto template = templates.get(templateId);
        if (template != null && template.title() != null) {
            return template.title();
        }
        return workouts.stream()
                .flatMap(w -> w.sets().stream())
                .filter(s -> templateId.equals(s.templateId()))
                .map(SetDto::exerciseTitle)
                .filter(Objects::nonNull)
                .findFirst()
                .orElse(templateId);
    }

    /** One point per workout that contains the exercise, oldest first. */
    private List<ExercisePointDto> history(String templateId, List<WorkoutDetailsDto> workouts) {
        return workouts.stream()
                .sorted(Comparator.comparing(WorkoutDetailsDto::startTime))
                .map(workout -> point(templateId, workout))
                .filter(Objects::nonNull)
                .toList();
    }

    private ExercisePointDto point(String templateId, WorkoutDetailsDto workout) {
        List<SetDto> sets = workout.sets().stream()
                .filter(s -> templateId.equals(s.templateId()))
                .toList();
        if (sets.isEmpty()) {
            return null;
        }
        double oneRepMax =
                sets.stream().mapToDouble(SetMetrics::oneRepMaxKg).max().orElse(0);
        // No estimate (13 or more reps, bodyweight, timed sets) is null, not 0: a chart must not read it as a collapse.
        return new ExercisePointDto(
                workout.startTime().atZone(zone).toLocalDate(),
                workout.id(),
                sets.stream().mapToDouble(SetMetrics::maxWeightKg).max().orElse(0),
                oneRepMax > 0 ? oneRepMax : null,
                sets.stream().mapToDouble(SetMetrics::volumeKg).sum(),
                (int) sets.stream().filter(SetMetrics::isWorking).count());
    }

    private static ExerciseSummaryDto summary(
            String templateId, List<ExercisePointDto> history, String title, ExerciseTemplateDto template) {
        LocalDate last = history.getLast().date();
        return new ExerciseSummaryDto(
                templateId,
                title,
                template == null ? null : template.primaryMuscleGroup(),
                template == null ? List.of() : template.secondaryMuscleGroups(),
                history.size(),
                history.stream()
                        .mapToDouble(ExercisePointDto::maxWeightKg)
                        .max()
                        .orElse(0),
                history.stream()
                        .map(ExercisePointDto::oneRepMaxKg)
                        .filter(Objects::nonNull)
                        .mapToDouble(Double::doubleValue)
                        .max()
                        .orElse(0),
                history.stream().mapToDouble(ExercisePointDto::volumeKg).sum(),
                last);
    }
}
