package io.github.alessiopalomba.ghisa.model.dto.plan;

import io.github.alessiopalomba.ghisa.model.plan.PhaseKind;
import org.jspecify.annotations.Nullable;

/** A phase as the user sends it, or as Claude proposes it. */
public record PhaseInputDto(
        PhaseKind kind,
        String name,
        Integer weeks,
        @Nullable String notes) {}
