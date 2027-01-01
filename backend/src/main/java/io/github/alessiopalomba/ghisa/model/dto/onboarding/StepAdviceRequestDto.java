package io.github.alessiopalomba.ghisa.model.dto.onboarding;

import io.github.alessiopalomba.ghisa.model.onboarding.InterviewStep;

/** What is on screen in the interview, not saved yet. */
public record StepAdviceRequestDto(InterviewStep step, String answers) {}
