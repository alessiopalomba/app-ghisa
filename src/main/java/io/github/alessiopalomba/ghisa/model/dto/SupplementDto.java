package io.github.alessiopalomba.ghisa.model.dto;

import io.github.alessiopalomba.ghisa.model.DoseUnit;
import java.util.UUID;

/**
 * A supplement of the user; the dose is the daily total. In a PUT body {@code id} and {@code warning} are ignored and a
 * missing {@code active} means active.
 */
public record SupplementDto(
        UUID id,
        String name,
        String catalogKey,
        Double doseAmount,
        DoseUnit doseUnit,
        String timing,
        String notes,
        Boolean active,
        String warning) {}
