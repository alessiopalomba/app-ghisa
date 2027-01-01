package io.github.alessiopalomba.ghisa.service.routines;

import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineSetDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditSetDto;
import io.github.alessiopalomba.ghisa.service.history.WorkoutValidator;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.stream.Stream;

/**
 * Turns a stored Hevy routine into an own one. Hevy has no such limits, so what does not fit is cut or left empty:
 * the copy can always be saved again. Supersets and custom metrics are not copied, and the routine is reported as copied in part.
 */
final class OwnRoutineImport {

    private static final String UNTITLED = "Senza nome";

    private OwnRoutineImport() {}

    static OwnRoutineDto copy(RoutineEditDto source, String folder) {
        List<OwnRoutineExerciseDto> exercises = new ArrayList<>();
        int room = WorkoutValidator.MAX_SETS;
        for (RoutineEditExerciseDto exercise : source.exercises().stream()
                .limit(OwnRoutineValidator.MAX_EXERCISES)
                .toList()) {
            List<OwnRoutineSetDto> sets = exercise.sets().stream()
                    .limit(room)
                    .map(OwnRoutineImport::set)
                    .toList();
            room -= sets.size();
            String templateId = cut(exercise.templateId(), WorkoutValidator.MAX_TEXT);
            Integer rest = exercise.restSeconds() == null
                    ? null
                    : Math.clamp(exercise.restSeconds(), 0, OwnRoutineValidator.MAX_REST_SECONDS);
            exercises.add(new OwnRoutineExerciseDto(
                    templateId,
                    orElse(cut(exercise.title(), WorkoutValidator.MAX_TEXT), templateId),
                    rest,
                    cut(String.join("\n", exercise.notes()), OwnRoutineValidator.MAX_NOTES),
                    sets));
        }
        return new OwnRoutineDto(
                null,
                orElse(cut(source.title(), WorkoutValidator.MAX_TEXT), UNTITLED),
                cut(folder, OwnRoutineValidator.MAX_FOLDER),
                null,
                null,
                exercises,
                null);
    }

    /** Whether {@link #copy} leaves out something of the routine: over Ghisa's limits, or not kept by Ghisa. */
    static boolean cuts(RoutineEditDto source) {
        List<RoutineEditExerciseDto> exercises = source.exercises();
        return exercises.size() > OwnRoutineValidator.MAX_EXERCISES
                || exercises.stream().mapToInt(e -> e.sets().size()).sum() > WorkoutValidator.MAX_SETS
                || exercises.stream()
                        .anyMatch(e -> String.join("\n", e.notes()).length() > OwnRoutineValidator.MAX_NOTES)
                || exercises.stream().anyMatch(e -> e.supersetId() != null)
                || exercises.stream().flatMap(e -> e.sets().stream()).anyMatch(s -> {
                    OwnRoutineSetDto copy = set(s);
                    return s.customMetric() != null
                            || isRange(s) && copy.repsMax() == null
                            || s.weightKg() != null && copy.weightKg() == null
                            || s.reps() != null && copy.reps() == null
                            || s.durationSeconds() != null && copy.durationSeconds() == null
                            || s.distanceMeters() != null && copy.distanceMeters() == null;
                });
    }

    private static OwnRoutineSetDto set(RoutineEditSetDto set) {
        // The range is the target, also when Hevy sends a single number with it.
        Integer reps = fit(
                isRange(set)
                        ? set.repRangeStart()
                        : Stream.of(set.reps(), set.repRangeStart(), set.repRangeEnd())
                                .filter(Objects::nonNull)
                                .findFirst()
                                .orElse(null),
                WorkoutValidator.MAX_REPS);
        Integer repsMax = isRange(set) ? fit(set.repRangeEnd(), WorkoutValidator.MAX_REPS) : null;
        Double distance =
                set.distanceMeters() == null ? null : set.distanceMeters().doubleValue();
        return new OwnRoutineSetDto(
                WorkoutValidator.TYPES.contains(set.type() == null ? "" : set.type()) ? set.type() : "normal",
                fit(set.weightKg(), WorkoutValidator.MAX_WEIGHT_KG),
                reps,
                reps == null || repsMax == null || repsMax < reps ? null : repsMax,
                fit(set.durationSeconds(), WorkoutValidator.MAX_DURATION_SECONDS),
                fit(distance, WorkoutValidator.MAX_DISTANCE_METERS));
    }

    private static boolean isRange(RoutineEditSetDto set) {
        return set.repRangeStart() != null && set.repRangeEnd() != null;
    }

    private static <T extends Number> T fit(T value, double max) {
        return WorkoutValidator.isWithin(value, 0, max) ? value : null;
    }

    /** At most {@code max} characters, without leaving half of a UTF-16 pair; {@code null} if blank. */
    private static String cut(String text, int max) {
        if (text == null || text.isBlank()) {
            return null;
        }
        if (text.length() <= max) {
            return text;
        }
        return text.substring(0, Character.isHighSurrogate(text.charAt(max - 1)) ? max - 1 : max);
    }

    private static String orElse(String text, String fallback) {
        return text == null ? fallback : text;
    }
}
