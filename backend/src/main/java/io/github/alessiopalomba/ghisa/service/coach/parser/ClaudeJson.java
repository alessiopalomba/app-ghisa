package io.github.alessiopalomba.ghisa.service.coach.parser;

import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Finds the JSON object in what Claude answered: it is asked for bare JSON but may add words around it. */
public final class ClaudeJson {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private ClaudeJson() {}

    static JsonNode object(String answer) {
        int start = answer.indexOf('{');
        int end = answer.lastIndexOf('}');
        if (start < 0 || end < start) {
            throw new ClaudeUnavailableException("Il coach non ha risposto nel formato atteso: riprova.");
        }
        try {
            return JSON.readTree(answer.substring(start, end + 1));
        } catch (JacksonException e) {
            throw new ClaudeUnavailableException("Il coach non ha risposto nel formato atteso: riprova.");
        }
    }

    public static String cut(String text, int max) {
        return text.length() <= max ? text : text.substring(0, max);
    }
}
