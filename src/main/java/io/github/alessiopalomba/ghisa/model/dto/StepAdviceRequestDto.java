package io.github.alessiopalomba.ghisa.model.dto;

import io.github.alessiopalomba.ghisa.model.InterviewStep;

/** What is on screen in the interview, not saved yet. */
public record StepAdviceRequestDto(InterviewStep step, String answers) {}
