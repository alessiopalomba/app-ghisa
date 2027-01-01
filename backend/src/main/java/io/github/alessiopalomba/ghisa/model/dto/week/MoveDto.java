package io.github.alessiopalomba.ghisa.model.dto.week;

import java.time.LocalDate;
import java.time.LocalTime;

/** Where one occurrence of a weekly session goes (ADR 0039). */
public record MoveDto(LocalDate on, LocalTime time) {}
