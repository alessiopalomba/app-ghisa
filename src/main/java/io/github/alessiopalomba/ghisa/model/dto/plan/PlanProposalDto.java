package io.github.alessiopalomba.ghisa.model.dto.plan;

import java.util.List;

/** A draft plan from Claude: nothing is saved until the user confirms (ADR 0020). */
public record PlanProposalDto(String title, String rationale, List<PhaseInputDto> phases, double costUsd) {

    public PlanProposalDto {
        phases = List.copyOf(phases);
    }
}
