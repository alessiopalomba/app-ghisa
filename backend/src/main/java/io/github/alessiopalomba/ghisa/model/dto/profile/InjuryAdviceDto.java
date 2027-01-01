package io.github.alessiopalomba.ghisa.model.dto.profile;

import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * Claude's general advice on an injury. Never medical: {@code disclaimer} says so and is written by this app,
 * not by Claude. {@code canResume} is NOT_YET, CAREFULLY or YES.
 */
public record InjuryAdviceDto(
        @Nullable Integer estimatedDays,
        String rationale,
        String canResume,
        List<String> returnPlan,
        List<String> avoid,
        List<String> warnings,
        String disclaimer,
        double costUsd) {}
