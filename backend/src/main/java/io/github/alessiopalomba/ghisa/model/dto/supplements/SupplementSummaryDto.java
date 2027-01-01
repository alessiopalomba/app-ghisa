package io.github.alessiopalomba.ghisa.model.dto.supplements;

import io.github.alessiopalomba.ghisa.model.supplements.DoseUnit;

/** An active supplement as the coach reads it; {@code daysTaken} counts the seven days before today. */
public record SupplementSummaryDto(
        String name, Double doseAmount, DoseUnit doseUnit, int daysTaken, boolean aboveMaximum) {}
