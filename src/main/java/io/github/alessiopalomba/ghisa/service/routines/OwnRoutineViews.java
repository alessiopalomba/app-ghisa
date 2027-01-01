package io.github.alessiopalomba.ghisa.service.routines;

import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineSetDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditSetDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineExerciseDto;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

/** The routines of Ghisa in the shapes the coach and the metrics read (ADR 0029, 0036). */
public final class OwnRoutineViews {

    private OwnRoutineViews() {}

    public static List<RoutineDetailsDto> details(List<OwnRoutineDto> own) {
        return own.stream()
                .map(r -> new RoutineDetailsDto(
                        r.id().toString(),
                        r.title(),
                        null,
                        IntStream.range(0, r.exercises().size())
                                .mapToObj(i -> planned(i, r.exercises().get(i)))
                                .toList()))
                .toList();
    }

    /** Sets, reps and loads of the same routines. */
    public static List<RoutineEditDto> loads(List<OwnRoutineDto> own) {
        return own.stream()
                .map(r -> new RoutineEditDto(
                        r.id().toString(),
                        r.title(),
                        r.updatedAt(),
                        r.exercises().stream().map(OwnRoutineViews::edit).toList()))
                .toList();
    }

    /** Workouts done on a Hevy routine count for its own copy, so the two are one routine. */
    public static List<WorkoutDetailsDto> underOwnRoutine(List<OwnRoutineDto> own, List<WorkoutDetailsDto> workouts) {
        Map<String, String> copies = own.stream()
                .filter(r -> r.sourceHevyId() != null)
                .collect(Collectors.toMap(OwnRoutineDto::sourceHevyId, r -> r.id().toString()));
        return workouts.stream()
                .map(w -> w.routineId() != null && copies.containsKey(w.routineId())
                        ? underRoutine(w, copies.get(w.routineId()))
                        : w)
                .toList();
    }

    public static WorkoutDetailsDto underRoutine(WorkoutDetailsDto w, String routineId) {
        return new WorkoutDetailsDto(w.id(), w.title(), routineId, w.startTime(), w.endTime(), w.sets(), w.source());
    }

    private static RoutineExerciseDto planned(int index, OwnRoutineExerciseDto e) {
        return new RoutineExerciseDto(
                index,
                e.templateId(),
                e.title(),
                e.restSeconds(),
                e.notes(),
                e.sets().size());
    }

    private static RoutineEditExerciseDto edit(OwnRoutineExerciseDto e) {
        return new RoutineEditExerciseDto(
                e.templateId(),
                e.title(),
                null,
                e.restSeconds(),
                List.of(),
                e.sets().stream().map(OwnRoutineViews::edit).toList());
    }

    private static RoutineEditSetDto edit(OwnRoutineSetDto s) {
        boolean range = s.repsMax() != null;
        return new RoutineEditSetDto(
                s.type(),
                s.weightKg(),
                range ? null : s.reps(),
                range ? s.reps() : null,
                s.repsMax(),
                null,
                s.durationSeconds(),
                null);
    }
}
