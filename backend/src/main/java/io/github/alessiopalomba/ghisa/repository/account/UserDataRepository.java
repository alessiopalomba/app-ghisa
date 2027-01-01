package io.github.alessiopalomba.ghisa.repository.account;

import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Every row one person owns, across the tables: what deleting an account removes. */
@Repository
public class UserDataRepository {

    /** Every table with a {@code user_id}, children before parents. A test fails if a new table is missing here. */
    private static final List<String> TABLES = List.of(
            "chat_message",
            "conversation",
            "coach_note",
            "athlete_profile",
            "workout_set",
            "workout",
            "own_routine_set",
            "own_routine_exercise",
            "own_routine",
            "dismissed_hevy_routine",
            "saved_meal_item",
            "saved_meal",
            "meal_entry",
            "food",
            "nutrition_goal",
            "weekly_session",
            "session_choice",
            "morning_exercise",
            "morning_done",
            "run",
            "daily_check",
            "health_token",
            "health_day",
            "wake_time",
            "meal_time",
            "supplement_intake",
            "supplement",
            "plan_phase",
            "training_plan",
            "routine_archive",
            "injury",
            "hevy_write_audit",
            "hevy_resource_raw",
            "hevy_workout_raw",
            "hevy_sync_state");

    private static final String PERSONAL_RESOURCES =
            " AND (kind <> 'EXERCISE_TEMPLATE' OR payload ->> 'is_custom' = 'true')";

    private final JdbcClient jdbc;

    public UserDataRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** How many rows the person has in one of the tables above. */
    public long count(String table, UUID user) {
        if (!TABLES.contains(table)) {
            throw new IllegalArgumentException("Unknown table " + table);
        }
        return jdbc.sql("SELECT count(*) FROM " + table + " WHERE user_id = ?") // NOSONAR S2077: table checked above
                .param(user)
                .query(Long.class)
                .single();
    }

    /** Makes the transactions of one person take turns from here to their end. Call inside a transaction. */
    public void lockUntilCommit(UUID user) {
        jdbc.sql("SELECT pg_advisory_xact_lock(hashtext(?))")
                .param(user.toString())
                .query((row, n) -> n)
                .single();
    }

    /** Whether the person has any row at all; the public exercises a reset leaves behind do not count. */
    public boolean hasData(UUID user) {
        // A key for the phone is not data of the person.
        return TABLES.stream().filter(t -> !"health_token".equals(t)).anyMatch(table -> {
            String sql = "SELECT EXISTS (SELECT 1 FROM " + table + " WHERE user_id = ?"
                    + ("hevy_resource_raw".equals(table) ? PERSONAL_RESOURCES : "") + ")";
            return jdbc.sql(sql) // NOSONAR S2077: constants of this class
                    .param(user)
                    .query(Boolean.class)
                    .single();
        });
    }

    /** The data and the account. Call inside a transaction: all or nothing. */
    public void deleteEverythingOf(UUID user) {
        TABLES.forEach(table -> delete(table, "", user));
        jdbc.sql("DELETE FROM app_user WHERE id = ?").param(user).update();
    }

    /**
     * The data, keeping the account. Hevy's public exercises stay: who has no catalogue of their own reads the
     * administrator's (ADR 0034). Call inside a transaction.
     */
    public void deleteDataOf(UUID user) {
        TABLES.forEach(table -> delete(table, "hevy_resource_raw".equals(table) ? PERSONAL_RESOURCES : "", user));
    }

    private void delete(String table, String only, UUID user) {
        jdbc.sql("DELETE FROM " + table + " WHERE user_id = ?" + only) // NOSONAR S2077: constants of this class
                .param(user)
                .update();
    }

    /** Every row of the person, account included, as one JSON object with a list for each table. */
    public String exportOf(UUID user) {
        StringBuilder json = new StringBuilder("{\"account\":").append(rows("app_user", "id", user));
        for (String table : TABLES) {
            json.append(",\"").append(table).append("\":").append(rows(table, "user_id", user));
        }
        return json.append('}').toString();
    }

    private String rows(String table, String owner, UUID user) {
        // Postgres writes the JSON itself, so every column is there, jsonb payloads included.
        // The hash of the access key is of no use to who downloads the file.
        String columns = "health_token".equals(table) ? "user_id, created_at" : "*";
        String sql = "SELECT coalesce(json_agg(t), '[]')::text FROM (SELECT " + columns + " FROM " + table + " WHERE "
                + owner + " = ?) t";
        return jdbc.sql(sql) // NOSONAR S2077: names from this class only
                .param(user)
                .query(String.class)
                .single();
    }
}
