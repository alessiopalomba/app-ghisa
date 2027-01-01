package io.github.alessiopalomba.ghisa.model.dto.supplements;

import io.github.alessiopalomba.ghisa.model.supplements.DoseUnit;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * A supplement of the user; the dose is the daily total. In a PUT body {@code id} and {@code warning} are ignored and a
 * missing {@code active} means active.
 */
public record SupplementDto(
        UUID id,
        String name,
        @Nullable String catalogKey,
        @Nullable Double doseAmount,
        @Nullable DoseUnit doseUnit,
        @Nullable String timing,
        @Nullable String notes,
        Boolean active,
        @Nullable String warning) {}
