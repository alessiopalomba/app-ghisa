package io.github.alessiopalomba.ghisa.model.dto.week;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** What the user said about a session on a day; {@code recover} {@code null} = not answered. */
public record SessionChoiceDto(
        UUID sessionId,
        LocalDate date,
        boolean skipped,
        @Nullable Boolean recover,
        @Nullable LocalDate recoverOn,
        @Nullable LocalDate movedTo,
        @Nullable LocalTime movedTime,
        @Nullable String movedRoutine) {}
