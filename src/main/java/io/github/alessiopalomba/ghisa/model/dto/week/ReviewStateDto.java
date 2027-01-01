package io.github.alessiopalomba.ghisa.model.dto.week;

import java.util.List;

/** The weekly program and the morning routine together, as the review reads and writes them. */
public record ReviewStateDto(List<SessionDto> schedule, List<MorningExerciseDto> morning) {}
