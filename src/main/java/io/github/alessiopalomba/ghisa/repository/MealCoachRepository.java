package io.github.alessiopalomba.ghisa.repository;

import io.github.alessiopalomba.ghisa.model.MealSlot;
import io.github.alessiopalomba.ghisa.model.MealSuggestionRow;
import io.github.alessiopalomba.ghisa.model.dto.MealPrefsDto;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** The tables {@code meal_preference} and {@code meal_suggestion}. */
@Repository
public class MealCoachRepository {

    private static final String ONE_MEAL = " WHERE user_id = ? AND date = ? AND at_time = ?";

    private final JdbcClient jdbc;

    public MealCoachRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<MealPrefsDto> preferences(UUID user) {
        return jdbc.sql("SELECT allergies, avoid, cooking_minutes, on_request_only FROM meal_preference"
                        + " WHERE user_id = ?")
                .param(user)
                .query((row, i) ->
                        new MealPrefsDto(row.getString(1), row.getString(2), row.getInt(3), row.getBoolean(4)))
                .optional();
    }

    public void save(UUID user, MealPrefsDto p) {
        jdbc.sql("INSERT INTO meal_preference (user_id, allergies, avoid, cooking_minutes, on_request_only)"
                        + " VALUES (?, ?, ?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET allergies = EXCLUDED.allergies,"
                        + " avoid = EXCLUDED.avoid, cooking_minutes = EXCLUDED.cooking_minutes,"
                        + " on_request_only = EXCLUDED.on_request_only")
                .params(user, p.allergies(), p.avoid(), p.cookingMinutes(), p.onRequestOnly())
                .update();
    }

    /** One writer at a time for this user's suggestions, until the transaction ends. */
    public void lock(UUID user) {
        jdbc.sql("SELECT 1 FROM (SELECT pg_advisory_xact_lock(hashtextextended(?, 0))) AS held")
                .param("meal-coach/" + user)
                .query(Integer.class)
                .single();
    }

    public Optional<MealSuggestionRow> find(UUID user, MealSlot slot) {
        return jdbc.sql("SELECT pending, payload, error, eaten, updated_at FROM meal_suggestion" + ONE_MEAL)
                .params(user, slot.date(), slot.time())
                .query((row, i) -> new MealSuggestionRow(
                        row.getBoolean(1),
                        row.getString(2),
                        row.getString(3),
                        row.getBoolean(4),
                        row.getTimestamp(5).toInstant()))
                .optional();
    }

    /** Claude calls made for the meals of one day. */
    public int calls(UUID user, LocalDate date) {
        return sum("calls", user, date);
    }

    /** New proposals and retries asked for the meals of one day. */
    public int others(UUID user, LocalDate date) {
        return sum("others", user, date);
    }

    private int sum(String column, UUID user, LocalDate date) {
        String sql = "SELECT coalesce(sum(" + column + "), 0) FROM meal_suggestion WHERE user_id = ? AND date = ?";
        return jdbc.sql(sql) // NOSONAR S2077: column names from this class only
                .params(user, date)
                .query(Integer.class)
                .single();
    }

    /** Marks a call as under way. The answer kept from before stays until the new one arrives. */
    public void claim(UUID user, MealSlot slot, boolean another, Instant now) {
        jdbc.sql("INSERT INTO meal_suggestion (user_id, date, at_time, pending, calls, others, eaten, updated_at)"
                        + " VALUES (?, ?, ?, TRUE, 1, ?, FALSE, ?) ON CONFLICT (user_id, date, at_time) DO UPDATE SET"
                        + " pending = TRUE, error = NULL, calls = meal_suggestion.calls + 1,"
                        + " others = meal_suggestion.others + EXCLUDED.others, updated_at = EXCLUDED.updated_at")
                .params(user, slot.date(), slot.time(), another ? 1 : 0, Timestamp.from(now))
                .update();
    }

    public void answered(UUID user, MealSlot slot, String payload) {
        jdbc.sql("UPDATE meal_suggestion SET pending = FALSE, payload = ?, error = NULL" + ONE_MEAL)
                .params(payload, user, slot.date(), slot.time())
                .update();
    }

    public void failed(UUID user, MealSlot slot, String error) {
        jdbc.sql("UPDATE meal_suggestion SET pending = FALSE, error = ?" + ONE_MEAL)
                .params(error, user, slot.date(), slot.time())
                .update();
    }

    public void eaten(UUID user, MealSlot slot) {
        jdbc.sql("UPDATE meal_suggestion SET eaten = TRUE" + ONE_MEAL)
                .params(user, slot.date(), slot.time())
                .update();
    }
}
