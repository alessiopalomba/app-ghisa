package io.github.alessiopalomba.ghisa.model.dto;

import io.github.alessiopalomba.ghisa.model.PlanStatus;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** A plan with the dates of its phases worked out for today. */
public record PlanDto(
        UUID id,
        String name,
        String goal,
        int daysPerWeek,
        LocalDate startsOn,
        LocalDate endsOn,
        PlanStatus status,
        List<PlanPhaseDto> phases) {

    public PlanDto {
        phases = List.copyOf(phases);
    }
}
