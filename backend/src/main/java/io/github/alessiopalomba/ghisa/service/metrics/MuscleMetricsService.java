package io.github.alessiopalomba.ghisa.service.metrics;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.history.SetDto;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.metrics.MuscleVolumeDto;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * Weekly working sets and volume per primary muscle group (ADR 0014). Secondary muscles are not counted: an
 * exercise belongs to the one group Hevy gives as primary. Exercises without a known template are left out.
 */
@Service
public class MuscleMetricsService {

    private final ZoneId zone;

    public MuscleMetricsService(GhisaProperties properties) {
        this.zone = properties.zone();
    }

    /** Oldest week first, then by muscle group. */
    public List<MuscleVolumeDto> weekly(List<WorkoutDetailsDto> workouts, List<ExerciseTemplateDto> templates) {
        Map<String, String> muscleOf = templates.stream()
                .filter(t -> t.primaryMuscleGroup() != null)
                .collect(Collectors.toMap(
                        ExerciseTemplateDto::id, ExerciseTemplateDto::primaryMuscleGroup, (first, second) -> first));
        Map<Key, double[]> totals =
                new TreeMap<>(Comparator.comparing(Key::week).thenComparing(Key::muscle));
        for (WorkoutDetailsDto workout : workouts) {
            LocalDate week = SetMetrics.weekStart(workout.startTime(), zone);
            for (SetDto set : workout.sets()) {
                String muscle = set.templateId() == null ? null : muscleOf.get(set.templateId());
                if (muscle != null && SetMetrics.isWorking(set)) {
                    double[] total = totals.computeIfAbsent(new Key(week, muscle), key -> new double[2]);
                    total[0]++;
                    total[1] += SetMetrics.volumeKg(set);
                }
            }
        }
        return totals.entrySet().stream()
                .map(entry -> new MuscleVolumeDto(
                        entry.getKey().muscle(), entry.getKey().week(), (int) entry.getValue()[0], entry.getValue()[1]))
                .toList();
    }

    private record Key(LocalDate week, String muscle) {}
}
