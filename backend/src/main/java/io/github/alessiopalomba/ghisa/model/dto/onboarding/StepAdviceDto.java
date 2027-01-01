package io.github.alessiopalomba.ghisa.model.dto.onboarding;

import org.jspecify.annotations.Nullable;

/** A short answer from the coach about one interview screen. Nothing is saved. */
public record StepAdviceDto(String answer, @Nullable StepSuggestionDto suggestion, double costUsd) {}
