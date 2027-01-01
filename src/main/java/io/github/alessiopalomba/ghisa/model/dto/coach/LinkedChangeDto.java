package io.github.alessiopalomba.ghisa.model.dto.coach;

import io.github.alessiopalomba.ghisa.model.coach.LinkedAction;
import org.jspecify.annotations.Nullable;

/**
 * One thing that depends on what was saved: {@code title} says what, {@code why} says why, in Italian. {@code from} and
 * {@code to} are the values of an {@code APPLY} or {@code INFO}; {@code request} is the text for the coach of a
 * {@code COACH}, and {@code page} the page that asks it.
 */
public record LinkedChangeDto(
        String id,
        LinkedAction action,
        String title,
        @Nullable String from,
        @Nullable String to,
        String why,
        @Nullable String page,
        @Nullable String request) {}
