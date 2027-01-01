package io.github.alessiopalomba.ghisa.model.dto.supplements;

import java.time.LocalDate;
import java.util.List;

/** The active supplements on a day. */
public record SupplementDayDto(LocalDate date, List<SupplementDayItemDto> supplements) {}
