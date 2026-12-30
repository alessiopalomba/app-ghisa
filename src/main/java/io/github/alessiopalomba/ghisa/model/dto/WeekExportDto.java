package io.github.alessiopalomba.ghisa.model.dto;

import java.time.LocalDate;
import java.util.List;

/** Everything about the weekly program, to take away. */
public record WeekExportDto(
        List<SessionVersionDto> sessions,
        List<SessionChoiceDto> choices,
        MorningDto morning,
        List<LocalDate> morningDays,
        List<RunDto> runs) {}
