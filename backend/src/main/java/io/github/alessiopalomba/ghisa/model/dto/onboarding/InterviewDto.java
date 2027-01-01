package io.github.alessiopalomba.ghisa.model.dto.onboarding;

import io.github.alessiopalomba.ghisa.model.dto.profile.AthleteProfileDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryInputDto;
import org.jspecify.annotations.Nullable;

/** The one confirm of the coach interview (ADR 0037): the whole profile, and an injury if one was told. */
public record InterviewDto(
        AthleteProfileDto profile, @Nullable InjuryInputDto injury) {}
