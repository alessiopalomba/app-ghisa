package io.github.alessiopalomba.ghisa.model.dto.week;

import io.github.alessiopalomba.ghisa.model.week.RunKind;
import org.jspecify.annotations.Nullable;

/** A draft run from the coach, or rest. Nothing is saved. */
public record RunAdviceDto(
        String answer,
        boolean rest,
        @Nullable RunKind kind,
        @Nullable Integer durationSeconds,
        @Nullable Double distanceMeters,
        double costUsd) {}
