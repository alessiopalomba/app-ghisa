package io.github.alessiopalomba.ghisa.exception;

/** The routine changed on Hevy after the user read it. */
public class HevyConflictException extends RuntimeException {

    public HevyConflictException(String message) {
        super(message);
    }
}
