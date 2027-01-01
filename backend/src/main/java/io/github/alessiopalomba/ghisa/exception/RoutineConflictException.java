package io.github.alessiopalomba.ghisa.exception;

/** The routine changed, or is gone, since the client read it. */
public class RoutineConflictException extends RuntimeException {

    public RoutineConflictException(String message) {
        super(message);
    }
}
