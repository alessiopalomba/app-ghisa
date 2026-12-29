package io.github.alessiopalomba.ghisa.exception;

/** The id belongs to a workout imported from Hevy, which Ghisa does not overwrite. */
public class WorkoutConflictException extends RuntimeException {

    public WorkoutConflictException(String message) {
        super(message);
    }
}
