package io.github.alessiopalomba.ghisa.model.dto;

import io.github.alessiopalomba.ghisa.model.SignalLevel;

/** One line of the entry summary. {@code code} is stable (for the UI); {@code templateId} links to an exercise. */
public record SignalDto(String code, SignalLevel level, String title, String detail, String templateId) {
}