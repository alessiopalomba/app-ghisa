package io.github.alessiopalomba.ghisa.model.dto.metrics;

import java.time.LocalDate;
import org.jspecify.annotations.Nullable;

/** The answer to "can you make it up?": the day it will be made up, {@code null} for no. */
public record RecoveryDto(@Nullable LocalDate on) {}
