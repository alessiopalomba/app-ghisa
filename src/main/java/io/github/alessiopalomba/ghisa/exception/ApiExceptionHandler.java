package io.github.alessiopalomba.ghisa.exception;

import io.github.alessiopalomba.ghisa.model.dto.MessageDto;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Sends the user-facing message of {@link ClaudeUnavailableException} to the client: it was written for the user. */
@RestControllerAdvice
public class ApiExceptionHandler {

    @ExceptionHandler(ClaudeUnavailableException.class)
    public ResponseEntity<MessageDto> claudeUnavailable(ClaudeUnavailableException e) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(new MessageDto(e.getMessage()));
    }
}
