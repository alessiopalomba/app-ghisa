package io.github.alessiopalomba.ghisa.model.dto.profile;

import java.util.List;
import org.jspecify.annotations.Nullable;

/** The nights of the last seven days (newest first) and the latest weight the phone sent, however old. */
public record HealthSummaryDto(
        List<HealthDayDto> nights, @Nullable HealthDayDto weight) {}
