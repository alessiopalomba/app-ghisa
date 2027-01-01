package io.github.alessiopalomba.ghisa.model.dto.metrics;

import io.github.alessiopalomba.ghisa.model.metrics.SignalLevel;
import org.jspecify.annotations.Nullable;

/** One line of the entry summary. {@code code} is stable (for the UI); {@code templateId} links to an exercise. */
public record SignalDto(
        String code,
        SignalLevel level,
        String title,
        String detail,
        @Nullable String templateId) {}
