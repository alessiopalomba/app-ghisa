package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.model.MealSlot;
import io.github.alessiopalomba.ghisa.model.dto.MealTimeDto;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;

/** Which meal it is time for: from an hour before its time to an hour and a half after (ADR 0036). */
final class MealWindow {

    private static final Duration BEFORE = Duration.ofMinutes(60);
    private static final Duration AFTER = Duration.ofMinutes(90);

    private MealWindow() {}

    /**
     * The nearest meal whose window holds {@code now}. Yesterday's and tomorrow's meals count too, so a window can
     * cross midnight; times are compared as instants, so the clock change does not stretch it.
     */
    static Optional<MealSlot> at(List<MealTimeDto> meals, Instant now, ZoneId zone) {
        LocalDate today = LocalDate.ofInstant(now, zone);
        return Stream.of(today.minusDays(1), today, today.plusDays(1))
                .flatMap(date -> meals.stream().map(m -> new MealSlot(m.name(), date, m.time())))
                .filter(slot -> {
                    Instant meal = instant(slot, zone);
                    return !now.isBefore(meal.minus(BEFORE)) && !now.isAfter(meal.plus(AFTER));
                })
                .min(Comparator.comparing(
                        slot -> Duration.between(now, instant(slot, zone)).abs()));
    }

    private static Instant instant(MealSlot slot, ZoneId zone) {
        return ZonedDateTime.of(slot.date(), slot.time(), zone).toInstant();
    }
}
