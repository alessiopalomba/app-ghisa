package io.github.alessiopalomba.ghisa.model.dto.plan;

import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineDto;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * The one confirm from the plan to the calendar (ADR 0039). {@code plan} is made when none is active; {@code phaseId}
 * names the phase of the active one (default: the one being followed). {@code weekdays} (1 = Monday) empty: the
 * calendar is left alone, else the routines rotate over those days at {@code time}.
 */
public record PlanStartDto(
        @Nullable PlanInputDto plan,
        @Nullable UUID phaseId,
        List<OwnRoutineDto> routines,
        List<Integer> weekdays,
        @Nullable LocalTime time) {}
