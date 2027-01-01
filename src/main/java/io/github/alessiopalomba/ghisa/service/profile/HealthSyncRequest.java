package io.github.alessiopalomba.ghisa.service.profile;

import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.dto.profile.HealthDayDto;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Reads what a Shortcut sends: {@code {"days":[{"date":"2027-01-01","weightKg":"72,5","sleepMinutes":430}]}}. Numbers
 * may be texts with a comma, as an Italian iPhone writes them; an empty value or 0 means "no data". No message here
 * quotes what was sent.
 */
public final class HealthSyncRequest {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final Pattern NUMBER = Pattern.compile("\\d{1,6}([.,]\\d{1,8})?");

    private HealthSyncRequest() {}

    public static List<HealthDayDto> days(byte[] body) {
        JsonNode days;
        try {
            days = JSON.readTree(body).path("days");
        } catch (JacksonException e) {
            throw new InvalidRequestException("Il corpo non è JSON");
        }
        if (!days.isArray()) {
            throw new InvalidRequestException("Manca l'elenco days");
        }
        List<HealthDayDto> result = new ArrayList<>();
        for (JsonNode day : days) {
            Double sleep = number(day.path("sleepMinutes"), "sleepMinutes");
            result.add(new HealthDayDto(
                    date(day.path("date").asString("")),
                    number(day.path("weightKg"), "weightKg"),
                    // Bounded before the cast, or a huge number would wrap into a good one.
                    sleep == null ? null : Math.clamp(Math.round(sleep), -1, 1441)));
        }
        return result;
    }

    public static LocalDate date(String text) {
        try {
            return LocalDate.parse(text);
        } catch (DateTimeParseException e) {
            throw new InvalidRequestException("Data: scrivila come 2027-01-31");
        }
    }

    private static @Nullable Double number(JsonNode node, String name) {
        if (node.isMissingNode() || node.isNull()) {
            return null;
        }
        double value;
        if (node.isNumber()) {
            value = node.asDouble();
        } else {
            String text = node.asString("?").strip();
            if (text.isEmpty()) {
                return null;
            }
            if (!NUMBER.matcher(text).matches()) {
                throw new InvalidRequestException(name + ": non è un numero");
            }
            value = Double.parseDouble(text.replace(',', '.'));
        }
        return value == 0 ? null : value;
    }
}
