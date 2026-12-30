package io.github.alessiopalomba.ghisa.repository;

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

    /** The data and the account. Call inside a transaction: all or nothing. */
    public void deleteEverythingOf(UUID user) {
        for (String table : TABLES) {
            jdbc.sql("DELETE FROM " + table + " WHERE user_id = ?") // NOSONAR S2077: names from the list above
                    .param(user)
                    .update();
        }
        jdbc.sql("DELETE FROM app_user WHERE id = ?").param(user).update();
    }
}
