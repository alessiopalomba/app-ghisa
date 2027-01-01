package io.github.alessiopalomba.ghisa.model.dto.today;

import org.jspecify.annotations.Nullable;

/** What the user says of a morning, each from 1 to 5; soreness 5 = very sore. */
public record DailyCheckInputDto(
        Integer sleep,
        Integer energy,
        Integer soreness,
        @Nullable String note) {}
