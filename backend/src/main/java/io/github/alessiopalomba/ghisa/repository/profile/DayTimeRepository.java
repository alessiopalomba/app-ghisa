package io.github.alessiopalomba.ghisa.repository.profile;

import io.github.alessiopalomba.ghisa.model.dto.nutrition.MealTimeDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.DayTimesDto;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** The tables {@code wake_time} and {@code meal_time}. */
@Repository
public class DayTimeRepository {

    private final JdbcClient jdbc;

    public DayTimeRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public DayTimesDto find(UUID user) {
        LocalTime wake = jdbc.sql("SELECT at_time FROM wake_time WHERE user_id = ?")
                .param(user)
                .query((row, i) -> row.getObject(1, LocalTime.class))
                .optional()
                .orElse(null);
        List<MealTimeDto> meals = jdbc.sql("SELECT name, at_time FROM meal_time WHERE user_id = ? ORDER BY position")
                .param(user)
                .query((row, i) -> new MealTimeDto(row.getString(1), row.getObject(2, LocalTime.class)))
                .list();
        return new DayTimesDto(wake, meals);
    }

    /** Call inside a transaction: the old times go and the new ones come, one writer at a time. */
    public void replace(UUID user, DayTimesDto times) {
        jdbc.sql("SELECT 1 FROM (SELECT pg_advisory_xact_lock(hashtextextended(?, 0))) AS held")
                .param("day-times/" + user)
                .query(Integer.class)
                .single();
        jdbc.sql("DELETE FROM wake_time WHERE user_id = ?").param(user).update();
        jdbc.sql("DELETE FROM meal_time WHERE user_id = ?").param(user).update();
        if (times.wakeTime() != null) {
            jdbc.sql("INSERT INTO wake_time (user_id, at_time) VALUES (?, ?)")
                    .params(user, times.wakeTime())
                    .update();
        }
        for (int i = 0; i < times.meals().size(); i++) {
            MealTimeDto meal = times.meals().get(i);
            jdbc.sql("INSERT INTO meal_time (user_id, position, name, at_time) VALUES (?, ?, ?, ?)")
                    .params(user, i, meal.name(), meal.time())
                    .update();
        }
    }
}
