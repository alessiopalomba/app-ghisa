package io.github.alessiopalomba.ghisa.model.dto.profile;

import java.time.Instant;
import org.jspecify.annotations.Nullable;

/** Whether there is a key: {@code createdAt} is null without one. */
public record HealthKeyDto(@Nullable Instant createdAt) {}
