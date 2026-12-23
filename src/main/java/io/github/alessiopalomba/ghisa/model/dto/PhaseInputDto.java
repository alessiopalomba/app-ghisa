package io.github.alessiopalomba.ghisa.model.dto;

import io.github.alessiopalomba.ghisa.model.PhaseKind;

/** A phase as the user sends it, or as Claude proposes it. */
public record PhaseInputDto(PhaseKind kind, String name, Integer weeks, String notes) {
}
