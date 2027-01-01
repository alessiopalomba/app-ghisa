package io.github.alessiopalomba.ghisa.model.dto.week;

import java.time.LocalDate;
import org.jspecify.annotations.Nullable;

/** A session as it was from {@code validFrom} up to {@code validUntil} (excluded). */
public record SessionVersionDto(
        SessionDto session, LocalDate validFrom, @Nullable LocalDate validUntil) {}
