package io.github.alessiopalomba.ghisa.model.dto;

import org.jspecify.annotations.Nullable;

/** The one confirm of the coach interview (ADR 0037): the whole profile, and an injury if one was told. */
public record InterviewDto(
        AthleteProfileDto profile, @Nullable InjuryInputDto injury) {}
