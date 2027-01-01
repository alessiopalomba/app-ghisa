package io.github.alessiopalomba.ghisa.model.dto.coach;

import org.jspecify.annotations.Nullable;

/** What the user adds, if anything, when asking the coach for a draft. */
public record CoachRequestDto(@Nullable String request) {}
