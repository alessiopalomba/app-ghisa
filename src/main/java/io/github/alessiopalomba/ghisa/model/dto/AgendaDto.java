package io.github.alessiopalomba.ghisa.model.dto;

import java.time.LocalDate;
import java.util.List;

/** The program day by day around {@code today}. */
public record AgendaDto(LocalDate today, List<AgendaItemDto> items) {}
