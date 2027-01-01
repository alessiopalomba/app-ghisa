package io.github.alessiopalomba.ghisa.exception;

import io.github.alessiopalomba.ghisa.model.dto.coach.MessageDto;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * Sends the client a short message it can show to the user. Every message here was written by us for the user:
 * none carries the text of an upstream answer, a path or a secret.
 */
@RestControllerAdvice
public class ApiExceptionHandler {

    private static final Logger LOG = LoggerFactory.getLogger(ApiExceptionHandler.class);

    @ExceptionHandler(ClaudeUnavailableException.class)
    public ResponseEntity<MessageDto> claudeUnavailable(ClaudeUnavailableException e) {
        return reply(HttpStatus.SERVICE_UNAVAILABLE, e.getMessage());
    }

    @ExceptionHandler(InvalidRequestException.class)
    public ResponseEntity<MessageDto> invalidRequest(InvalidRequestException e) {
        return reply(HttpStatus.BAD_REQUEST, e.getMessage());
    }

    @ExceptionHandler({WorkoutConflictException.class, RoutineConflictException.class, ReviewConflictException.class})
    public ResponseEntity<MessageDto> conflict(RuntimeException e) {
        return reply(HttpStatus.CONFLICT, e.getMessage());
    }

    /** What Hevy said stays in the log of the caller; the user only learns that Hevy did not answer as expected. */
    @ExceptionHandler(HevyApiException.class)
    public ResponseEntity<MessageDto> hevyFailed(HevyApiException e) {
        LOG.warn("Hevy call failed: {}", e.getMessage());
        String status =
                e.statusCode().isPresent() ? " (errore HTTP " + e.statusCode().getAsInt() + ")" : "";
        return reply(HttpStatus.BAD_GATEWAY, "Hevy non ha risposto come previsto" + status + ": riprova tra poco.");
    }

    private static ResponseEntity<MessageDto> reply(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(new MessageDto(message));
    }
}
