package io.github.alessiopalomba.ghisa.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;

/** Claude Code could not answer (not installed, busy, too slow, error or unreadable answer). The message is for the user. */
@ResponseStatus(HttpStatus.SERVICE_UNAVAILABLE)
public class ClaudeUnavailableException extends RuntimeException {

    public ClaudeUnavailableException(String message) {
        super(message);
    }
}
