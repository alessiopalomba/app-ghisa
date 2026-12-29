package io.github.alessiopalomba.ghisa.model.dto;

import io.github.alessiopalomba.ghisa.model.DoseUnit;

/** The daily amount above which Ghisa warns, what that number is and where it was read. */
public record SupplementLimitDto(double amount, DoseUnit unit, String text, String sourceUrl) {
}
