package io.github.alessiopalomba.ghisa.service;

import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import io.github.alessiopalomba.ghisa.model.dto.OwnRoutineDto;
import io.github.alessiopalomba.ghisa.model.dto.OwnRoutineExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineEditDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineEditExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineEditSetDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineExerciseDto;

/** The routines the coach reads (ADR 0029): the own ones, then the Hevy ones that no own one was imported from. */
public final class OwnRoutineUnion {

    private OwnRoutineUnion() {
    }

    public static List<RoutineDetailsDto> details(List<OwnRoutineDto> own, List<RoutineDetailsDto> hevy) {
        Set<String> imported = imported(own);
        return Stream.concat(own.stream().map(r -> new RoutineDetailsDto(r.id().toString(), r.title(), null,
                        IntStream.range(0, r.exercises().size()).mapToObj(i -> planned(i, r.exercises().get(i))).toList())),
                hevy.stream().filter(r -> !imported.contains(r.id()))).toList();
    }

    /** Sets, reps and loads of the same routines. */
    public static List<RoutineEditDto> loads(List<OwnRoutineDto> own, List<RoutineEditDto> hevy) {
        Set<String> imported = imported(own);
        return Stream.concat(own.stream().map(r -> new RoutineEditDto(r.id().toString(), r.title(), r.updatedAt(),
                        r.exercises().stream().map(OwnRoutineUnion::edit).toList())),
                hevy.stream().filter(r -> !imported.contains(r.id()))).toList();
    }

    private static Set<String> imported(List<OwnRoutineDto> own) {
        return own.stream().map(OwnRoutineDto::sourceHevyId).filter(Objects::nonNull).collect(Collectors.toSet());
    }

    private static RoutineExerciseDto planned(int index, OwnRoutineExerciseDto e) {
        return new RoutineExerciseDto(index, e.templateId(), e.title(), e.restSeconds(), e.notes(), e.sets().size());
    }

    private static RoutineEditExerciseDto edit(OwnRoutineExerciseDto e) {
        return new RoutineEditExerciseDto(e.templateId(), e.title(), null, e.restSeconds(), List.of(),
                e.sets().stream().map(s -> new RoutineEditSetDto(s.type(), s.weightKg(), s.reps(), null, null, null,
                        s.durationSeconds(), null)).toList());
    }
}
