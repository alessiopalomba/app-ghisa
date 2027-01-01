package io.github.alessiopalomba.ghisa.model.dto.week;

import java.util.List;

/** A draft morning routine from the coach. Nothing is saved. */
public record MorningAdviceDto(String answer, List<MorningExerciseDto> exercises, double costUsd) {}
