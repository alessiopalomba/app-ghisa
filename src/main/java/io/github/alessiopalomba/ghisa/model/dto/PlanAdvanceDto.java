package io.github.alessiopalomba.ghisa.model.dto;

/** What passing on from a phase did: whether the phase was closed (every routine moved or gone), how the archiving went, the plan now. */
public record PlanAdvanceDto(boolean advanced, RoutineArchiveResultDto archive, PlanDto plan) {
}
