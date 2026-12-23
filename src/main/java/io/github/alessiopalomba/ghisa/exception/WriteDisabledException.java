package io.github.alessiopalomba.ghisa.exception;

/** Changing Hevy data is switched off (ghisa.write.enabled). */
public class WriteDisabledException extends RuntimeException {

    public WriteDisabledException(String message) {
        super(message);
    }
}
