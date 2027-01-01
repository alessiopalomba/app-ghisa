package io.github.alessiopalomba.ghisa.model.dto.week;

import java.util.List;

/** The morning routine: a {@code PUT} replaces it. */
public record MorningDto(List<MorningExerciseDto> exercises) {}
