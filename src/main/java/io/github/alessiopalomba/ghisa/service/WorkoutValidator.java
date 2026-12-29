package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.dto.OwnWorkoutDto;
import io.github.alessiopalomba.ghisa.model.dto.SetDto;
import java.time.Duration;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** What a workout sent by the phone must look like (ADR 0028). The messages carry no value the user sent. */
final class WorkoutValidator {

    private static final int MAX_TEXT = 200;
    private static final int MAX_SETS = 200;
    private static final Set<String> TYPES = Set.of("normal", "warmup", "failure", "dropset");
    private static final double MAX_WEIGHT_KG = 1000;
    private static final int MAX_REPS = 1000;
    private static final int MAX_DURATION_SECONDS = 86_400;
    private static final double MAX_DISTANCE_METERS = 1_000_000;
    private static final double MIN_RPE = 1;
    private static final double MAX_RPE = 10;
    private static final Duration MAX_LENGTH = Duration.ofHours(24);
    private static final Duration MAX_AHEAD = Duration.ofDays(1);

    private WorkoutValidator() {
    }

    static void validate(OwnWorkoutDto workout, Instant now) {
        require(isText(workout.title()), "title: between 1 and 200 characters");
        require(workout.routineId() == null || isText(workout.routineId()), "routineId: between 1 and 200 characters");
        validateTimes(workout.startTime(), workout.endTime(), now);
        validateSets(workout.sets());
    }

    private static void validateTimes(Instant start, Instant end, Instant now) {
        require(start != null && end != null, "startTime and endTime are required");
        require(!start.isAfter(now.plus(MAX_AHEAD)), "startTime: at most one day in the future");
        require(!end.isBefore(start) && !end.isAfter(start.plus(MAX_LENGTH)),
                "endTime: from startTime to 24 hours after it");
    }

    private static void validateSets(List<SetDto> sets) {
        require(sets != null && !sets.isEmpty() && sets.size() <= MAX_SETS, "sets: between 1 and 200");
        Set<List<Integer>> positions = new HashSet<>();
        for (SetDto set : sets) {
            require(set != null, "sets: no empty entries");
            validateSet(set);
            require(positions.add(List.of(set.exerciseIndex(), set.setIndex())),
                    "sets: the same exerciseIndex and setIndex twice");
        }
    }

    private static void validateSet(SetDto set) {
        require(set.exerciseIndex() >= 0 && set.setIndex() >= 0, "exerciseIndex and setIndex cannot be negative");
        require(isText(set.templateId()) && isText(set.exerciseTitle()),
                "templateId and exerciseTitle: between 1 and 200 characters");
        require(TYPES.contains(set.type()), "type: normal, warmup, failure or dropset");
        require(isWithin(set.weightKg(), 0, MAX_WEIGHT_KG), "weightKg: between 0 and 1000");
        require(isWithin(set.reps(), 0, MAX_REPS), "reps: between 0 and 1000");
        require(isWithin(set.durationSeconds(), 0, MAX_DURATION_SECONDS), "durationSeconds: between 0 and 86400");
        require(isWithin(set.distanceMeters(), 0, MAX_DISTANCE_METERS), "distanceMeters: between 0 and 1000000");
        require(isWithin(set.rpe(), MIN_RPE, MAX_RPE), "rpe: between 1 and 10");
    }

    /** Postgres refuses the NUL character. */
    private static boolean isText(String text) {
        return text != null && !text.isBlank() && text.length() <= MAX_TEXT && text.indexOf(0) < 0;
    }

    /** An absent value is fine. */
    private static boolean isWithin(Number value, double min, double max) {
        return value == null || value.doubleValue() >= min && value.doubleValue() <= max;
    }

    private static void require(boolean condition, String message) {
        if (!condition) {
            throw new InvalidRequestException(message);
        }
    }
}
