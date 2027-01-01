package io.github.alessiopalomba.ghisa.model.dto.week;

import java.util.List;

/** The whole weekly program in force: a {@code PUT} replaces it. */
public record ScheduleDto(List<SessionDto> sessions) {}
