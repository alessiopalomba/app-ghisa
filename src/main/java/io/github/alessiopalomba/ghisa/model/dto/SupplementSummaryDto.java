package io.github.alessiopalomba.ghisa.model.dto;

import io.github.alessiopalomba.ghisa.model.DoseUnit;

/** An active supplement as the coach reads it; {@code daysTaken} counts the seven days before today. */
public record SupplementSummaryDto(
        String name, Double doseAmount, DoseUnit doseUnit, int daysTaken, boolean aboveMaximum) {}
