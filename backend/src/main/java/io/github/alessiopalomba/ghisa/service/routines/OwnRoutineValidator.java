package io.github.alessiopalomba.ghisa.service.routines;

import static io.github.alessiopalomba.ghisa.service.history.WorkoutValidator.isText;
import static io.github.alessiopalomba.ghisa.service.history.WorkoutValidator.isWithin;
import static io.github.alessiopalomba.ghisa.service.history.WorkoutValidator.require;

import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineSetDto;
import io.github.alessiopalomba.ghisa.service.history.WorkoutValidator;
import java.util.Objects;

/** What a routine sent by the client must look like (ADR 0029): the limits of ADR 0028 plus rest, notes and folder. */
final class OwnRoutineValidator {

    static final int MAX_FOLDER = 100;
    static final int MAX_NOTES = 1000;
    static final int MAX_REST_SECONDS = 3600;
    static final int MAX_EXERCISES = 50;

    private OwnRoutineValidator() {}

    static void validate(OwnRoutineDto routine) {
        require(isText(routine.title()), "Titolo: da 1 a 200 caratteri");
        require(routine.folder() == null || isText(routine.folder(), MAX_FOLDER), "Cartella: al massimo 100 caratteri");
        require(
                routine.exercises() != null
                        && routine.exercises().size() <= MAX_EXERCISES
                        && routine.exercises().stream().allMatch(Objects::nonNull),
                "Esercizi: da 0 a 50");
        routine.exercises().forEach(OwnRoutineValidator::validateExercise);
        require(
                routine.exercises().stream().mapToInt(e -> e.sets().size()).sum() <= WorkoutValidator.MAX_SETS,
                "Serie: al massimo 200 in una scheda");
    }

    private static void validateExercise(OwnRoutineExerciseDto exercise) {
        require(isText(exercise.templateId()) && isText(exercise.title()), "Esercizio e nome: da 1 a 200 caratteri");
        require(isWithin(exercise.restSeconds(), 0, MAX_REST_SECONDS), "Recupero: da 0 a 3600 secondi");
        require(exercise.notes() == null || isText(exercise.notes(), MAX_NOTES), "Note: al massimo 1000 caratteri");
        require(
                exercise.sets() != null && exercise.sets().stream().allMatch(Objects::nonNull),
                "Serie: un elenco senza voci vuote");
        exercise.sets().forEach(OwnRoutineValidator::validateSet);
    }

    private static void validateSet(OwnRoutineSetDto set) {
        require(
                set.type() != null && WorkoutValidator.TYPES.contains(set.type()),
                "Tipo di serie: normal, warmup, failure o dropset");
        require(isWithin(set.weightKg(), 0, WorkoutValidator.MAX_WEIGHT_KG), "Peso: da 0 a 1000 kg");
        require(isWithin(set.reps(), 0, WorkoutValidator.MAX_REPS), "Ripetizioni: da 0 a 1000");
        require(
                set.repsMax() == null
                        || set.reps() != null && isWithin(set.repsMax(), set.reps(), WorkoutValidator.MAX_REPS),
                "Ripetizioni massime: da quelle minime a 1000");
        require(
                isWithin(set.durationSeconds(), 0, WorkoutValidator.MAX_DURATION_SECONDS),
                "Durata: da 0 a 86400 secondi");
        require(
                isWithin(set.distanceMeters(), 0, WorkoutValidator.MAX_DISTANCE_METERS),
                "Distanza: da 0 a 1000000 metri");
    }
}
