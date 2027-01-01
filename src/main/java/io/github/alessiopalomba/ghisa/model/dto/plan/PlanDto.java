package io.github.alessiopalomba.ghisa.model.dto.plan;

import io.github.alessiopalomba.ghisa.model.plan.PlanStatus;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** A plan with the dates of its phases worked out for today. */
public record PlanDto(
        UUID id,
        String name,
        @Nullable String goal,
        int daysPerWeek,
        LocalDate startsOn,
        LocalDate endsOn,
        PlanStatus status,
        List<PlanPhaseDto> phases) {

    public PlanDto {
        phases = List.copyOf(phases);
    }
}
