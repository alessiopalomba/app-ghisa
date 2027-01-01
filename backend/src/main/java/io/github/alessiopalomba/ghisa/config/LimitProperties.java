package io.github.alessiopalomba.ghisa.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Ceilings against abuse with signup open, far above what one person uses. {@code users}: accounts in all (the
 * administrator always gets in). {@code requestBytes}: size of a request body. The others: rows one ordinary user may
 * keep; the administrator has none.
 */
@ConfigurationProperties("ghisa.limits")
public record LimitProperties(
        @DefaultValue("50") int users,
        @DefaultValue("1048576") long requestBytes,
        @DefaultValue("5000") int workouts,
        @DefaultValue("300") int routines,
        @DefaultValue("2000") int foods,
        @DefaultValue("300") int savedMeals,
        @DefaultValue("30000") int mealEntries,
        @DefaultValue("100") int supplements,
        @DefaultValue("20000") int supplementIntakes,
        @DefaultValue("500") int injuries,
        @DefaultValue("100") int plans,
        @DefaultValue("2000") int scheduleRows,
        @DefaultValue("5000") int sessionChoices,
        @DefaultValue("5000") int morningDays,
        @DefaultValue("5000") int runs,
        @DefaultValue("5000") int dailyChecks,
        @DefaultValue("5000") int healthDays) {}
