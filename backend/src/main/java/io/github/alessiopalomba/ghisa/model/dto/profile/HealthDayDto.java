package io.github.alessiopalomba.ghisa.model.dto.profile;

import java.time.LocalDate;
import org.jspecify.annotations.Nullable;

/** One day of Apple Health; {@code sleepMinutes} is the night that ended on {@code date}. */
public record HealthDayDto(
        LocalDate date, @Nullable Double weightKg, @Nullable Integer sleepMinutes) {}
