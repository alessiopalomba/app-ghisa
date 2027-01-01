package io.github.alessiopalomba.ghisa.model.dto.routines;

import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryDto;
import java.util.List;

/**
 * The starter programme built by fixed rules (ADR 0043), never saved: the fields of {@link ProgramProposalDto}
 * ({@code costUsd} always 0), so the same preview and confirm serve it, plus the injuries to show next to it.
 */
public record StarterProgramDto(
        String title, String rationale, List<ProgramDayDto> days, double costUsd, List<InjuryDto> injuries) {

    public StarterProgramDto {
        days = List.copyOf(days);
        injuries = List.copyOf(injuries);
    }
}
