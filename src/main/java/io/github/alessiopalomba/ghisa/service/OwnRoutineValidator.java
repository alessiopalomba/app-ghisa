package io.github.alessiopalomba.ghisa.service;

import java.util.Objects;
import io.github.alessiopalomba.ghisa.model.dto.OwnRoutineDto;
import io.github.alessiopalomba.ghisa.model.dto.OwnRoutineExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.OwnRoutineSetDto;

import static io.github.alessiopalomba.ghisa.service.WorkoutValidator.isText;
import static io.github.alessiopalomba.ghisa.service.WorkoutValidator.isWithin;
import static io.github.alessiopalomba.ghisa.service.WorkoutValidator.require;

/** What a routine sent by the client must look like (ADR 0029): the limits of ADR 0028 plus rest, notes and folder. */
final class OwnRoutineValidator {

    static final int MAX_FOLDER = 100;
    static final int MAX_NOTES = 1000;
    static final int MAX_REST_SECONDS = 3600;
    static final int MAX_EXERCISES = 50;

    private OwnRoutineValidator() {
    }

    static void validate(OwnRoutineDto routine) {
        require(isText(routine.title()), "title: between 1 and 200 characters");
        require(routine.folder() == null || isText(routine.folder(), MAX_FOLDER), "folder: up to 100 characters");
        require(routine.exercises() != null && routine.exercises().size() <= MAX_EXERCISES
                && routine.exercises().stream().allMatch(Objects::nonNull), "exercises: between 0 and 50");
        routine.exercises().forEach(OwnRoutineValidator::validateExercise);
        require(routine.exercises().stream().mapToInt(e -> e.sets().size()).sum() <= WorkoutValidator.MAX_SETS,
                "sets: at most 200 in a routine");
    }

    private static void validateExercise(OwnRoutineExerciseDto exercise) {
        require(isText(exercise.templateId()) && isText(exercise.title()),
                "templateId and title: between 1 and 200 characters");
        require(isWithin(exercise.restSeconds(), 0, MAX_REST_SECONDS), "restSeconds: between 0 and 3600");
        require(exercise.notes() == null || isText(exercise.notes(), MAX_NOTES), "notes: up to 1000 characters");
        require(exercise.sets() != null && exercise.sets().stream().allMatch(Objects::nonNull),
                "sets: a list without empty entries");
        exercise.sets().forEach(OwnRoutineValidator::validateSet);
    }

    private static void validateSet(OwnRoutineSetDto set) {
        WorkoutValidator.validateValues(set.type(), set.weightKg(), set.reps(), set.durationSeconds(),
                set.distanceMeters());
    }
}
