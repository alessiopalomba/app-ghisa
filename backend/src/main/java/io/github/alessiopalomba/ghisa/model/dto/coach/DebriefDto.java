package io.github.alessiopalomba.ghisa.model.dto.coach;

import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementAdviceDto;
import java.util.List;

/** How a workout went and what to have now. Nothing is saved. */
public record DebriefDto(String answer, String food, List<SupplementAdviceDto> supplements, double costUsd) {}
