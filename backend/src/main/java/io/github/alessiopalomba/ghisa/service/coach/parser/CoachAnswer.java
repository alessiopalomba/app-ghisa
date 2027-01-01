package io.github.alessiopalomba.ghisa.service.coach.parser;

import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import tools.jackson.databind.JsonNode;

/** The {@code answer} text every short advice of the coach must have. */
final class CoachAnswer {

    static final int MAX_CHARS = 700;

    private CoachAnswer() {}

    static String of(JsonNode root) {
        String answer = root.path("answer").asString("").strip();
        if (answer.isEmpty()) {
            throw new ClaudeUnavailableException("Il coach ha dato una risposta incompleta: riprova.");
        }
        return ClaudeJson.cut(answer, MAX_CHARS);
    }
}
