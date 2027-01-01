package io.github.alessiopalomba.ghisa.model.dto.onboarding;

import java.util.List;
import org.jspecify.annotations.Nullable;

/** What the user may apply to the answers: only the fields of the step asked about are filled. */
public record StepSuggestionDto(
        List<String> goals,
        List<Integer> weekdays,
        @Nullable String time,
        @Nullable Integer minutes) {}
