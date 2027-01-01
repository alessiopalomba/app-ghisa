package io.github.alessiopalomba.ghisa.model.dto.plan;

import io.github.alessiopalomba.ghisa.model.plan.PhaseKind;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** A phase with its days. {@code daysLeft} counts from today to its last day (0 on the last day) and is negative once over. */
public record PlanPhaseDto(
        UUID id,
        int position,
        PhaseKind kind,
        String name,
        int weeks,
        @Nullable String notes,
        LocalDate startsOn,
        LocalDate endsOn,
        PhaseState state,
        int daysLeft,
        List<String> routineIds) {}
