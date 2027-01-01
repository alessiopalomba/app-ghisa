package io.github.alessiopalomba.ghisa.service.nutrition;

import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/** Reads what the nutrition and supplement endpoints receive, answering in Italian without quoting it. */
public final class NutritionRequest {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private NutritionRequest() {}

    public static <T> T body(byte[] body, Class<T> type) {
        try {
            T value = JSON.readValue(body, type);
            if (value != null) {
                return value;
            }
        } catch (JacksonException e) {
            // Jackson's message may quote what the user sent: it goes neither to the answer nor to the log.
        }
        throw new InvalidRequestException("Il contenuto non è valido: controlla i campi e i loro tipi");
    }

    public static LocalDate date(String text) {
        try {
            return LocalDate.parse(text);
        } catch (DateTimeParseException e) {
            throw new InvalidRequestException("Data non valida: usa il formato AAAA-MM-GG");
        }
    }
}
