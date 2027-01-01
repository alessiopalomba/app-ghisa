package io.github.alessiopalomba.ghisa.model.dto.today;

import io.github.alessiopalomba.ghisa.model.today.TodayActionKind;
import java.time.LocalDate;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * A change to a session of today. {@code date} is the one the skip or move endpoint takes; {@code to} is set for a
 * move only.
 */
public record TodayActionDto(
        UUID sessionId,
        LocalDate date,
        TodayActionKind action,
        @Nullable LocalDate to) {}
