package io.github.alessiopalomba.ghisa.model.dto.routines;

import java.util.List;

/** A draft program from Claude: one routine per training day, never saved (ADR 0020). */
public record ProgramProposalDto(String title, String rationale, List<ProgramDayDto> days, double costUsd) {

    public ProgramProposalDto {
        days = List.copyOf(days);
    }
}
