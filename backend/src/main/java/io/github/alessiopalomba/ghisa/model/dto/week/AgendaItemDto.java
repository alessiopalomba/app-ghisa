package io.github.alessiopalomba.ghisa.model.dto.week;

import io.github.alessiopalomba.ghisa.model.week.AgendaStatus;
import java.time.LocalDate;
import org.jspecify.annotations.Nullable;

/**
 * A planned session on a day. {@code session.routineId} is the routine of that day after the slips, {@code title} its
 * name ({@code null} if it is gone). {@code movedTo}: where a missed or skipped strength session went.
 * {@code recovery}: this is a make-up session. {@code recoverOn}: the day a missed one can still be made up (the chosen
 * day if the answer was yes), {@code null} when there is nothing to ask. {@code recover}: the answer, if given.
 * {@code movedFrom}: the user moved this one occurrence here (or to another time) from that day.
 */
public record AgendaItemDto(
        LocalDate date,
        SessionDto session,
        @Nullable String title,
        AgendaStatus status,
        @Nullable LocalDate movedTo,
        boolean recovery,
        @Nullable LocalDate recoverOn,
        @Nullable Boolean recover,
        @Nullable LocalDate movedFrom) {}
