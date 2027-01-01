package io.github.alessiopalomba.ghisa.model.dto.coach;

import io.github.alessiopalomba.ghisa.model.onboarding.InterviewStep;

/** One principle of the knowledge base and the source it was checked against (ADR 0038). */
public record PrincipleDto(InterviewStep step, String text, String source, String url) {}
