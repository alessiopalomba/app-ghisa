package io.github.alessiopalomba.ghisa.controller.exercises;

import io.github.alessiopalomba.ghisa.controller.HevyStoredDataReader;
import io.github.alessiopalomba.ghisa.controller.history.AllWorkouts;
import io.github.alessiopalomba.ghisa.exception.HevyApiException;
import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.history.SetDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditExerciseDto;
import io.github.alessiopalomba.ghisa.model.hevy.HevyResourceKind;
import io.github.alessiopalomba.ghisa.service.hevy.HevyLinks;
import io.github.alessiopalomba.ghisa.service.hevy.StoredDataService;
import io.github.alessiopalomba.ghisa.service.routines.OwnRoutineService;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Stream;
import org.springframework.stereotype.Component;

/**
 * Refuses invented exercise ids in what the client saves. Valid ids are those of the catalogue and those the user
 * already has stored, so nothing saved or waiting offline stops being accepted.
 */
@Component
public class KnownExercises {

    private final ExerciseCatalog catalog;
    private final OwnRoutineService ownRoutines;
    private final AllWorkouts allWorkouts;
    private final StoredDataService storedData;
    private final HevyStoredDataReader reader;

    KnownExercises(
            ExerciseCatalog catalog,
            OwnRoutineService ownRoutines,
            AllWorkouts allWorkouts,
            StoredDataService storedData,
            HevyStoredDataReader reader) {
        this.catalog = catalog;
        this.ownRoutines = ownRoutines;
        this.allWorkouts = allWorkouts;
        this.storedData = storedData;
        this.reader = reader;
    }

    /** {@link #require} for routines as the client sent them: what is missing is left to their validator. */
    public void requireOf(List<OwnRoutineDto> routines) {
        if (routines != null) {
            require(routines.stream()
                    .filter(r -> r != null && r.exercises() != null)
                    .flatMap(r -> r.exercises().stream())
                    .filter(Objects::nonNull)
                    .map(OwnRoutineExerciseDto::templateId));
        }
    }

    /** Missing and blank ids are left to the validator of the save, which says what is wrong with them. */
    public void require(Stream<String> templateIds) {
        Set<String> unknown = new HashSet<>(templateIds
                .filter(id -> id != null && !id.isBlank())
                .map(HevyLinks::ghisaId)
                .toList());
        catalog.list().stream().map(ExerciseTemplateDto::id).forEach(unknown::remove);
        if (!unknown.isEmpty()) {
            stored().forEach(unknown::remove);
        }
        if (!unknown.isEmpty()) {
            throw new InvalidRequestException("Esercizio sconosciuto: sceglilo dall'elenco degli esercizi.");
        }
    }

    private Stream<String> stored() {
        Stream<String> own =
                ownRoutines.all().stream().flatMap(r -> r.exercises().stream()).map(OwnRoutineExerciseDto::templateId);
        Stream<String> done =
                allWorkouts.list().stream().flatMap(w -> w.sets().stream()).map(SetDto::templateId);
        Stream<String> imported =
                storedData.resourceJson(HevyResourceKind.ROUTINE).stream().flatMap(this::templateIds);
        return Stream.of(own, done, imported).flatMap(ids -> ids).filter(Objects::nonNull);
    }

    private Stream<String> templateIds(String hevyRoutine) {
        try {
            return reader.routineForEdit(hevyRoutine).exercises().stream().map(RoutineEditExerciseDto::templateId);
        } catch (HevyApiException e) {
            return Stream.empty(); // a routine that cannot be read offers no exercise either
        }
    }
}
