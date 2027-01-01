package io.github.alessiopalomba.ghisa.exception;

/** The program or the morning routine changed after the review was shown. */
public class ReviewConflictException extends RuntimeException {

    public ReviewConflictException(String message) {
        super(message);
    }
}
