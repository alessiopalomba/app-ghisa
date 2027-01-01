package io.github.alessiopalomba.ghisa.model.dto.week;

import io.github.alessiopalomba.ghisa.model.dto.profile.HealthSummaryDto;
import io.github.alessiopalomba.ghisa.model.dto.today.DailyCheckDto;
import java.util.List;

/** Program, morning routine, runs and agenda, as the coach reads them. */
public record WeekDto(
        List<SessionDto> sessions,
        MorningDto morning,
        List<RunDto> runs,
        AgendaDto agenda,
        List<DailyCheckDto> checks,
        HealthSummaryDto health) {}
