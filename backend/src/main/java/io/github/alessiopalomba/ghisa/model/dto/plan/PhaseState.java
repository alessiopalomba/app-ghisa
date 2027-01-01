package io.github.alessiopalomba.ghisa.model.dto.plan;

/** Where a phase is compared to today. */
/**
 * {@code DUE}: the planned weeks are over but the user has not confirmed passing on, so it is still the phase followed (ADR 0023).
 */
public enum PhaseState {
    UPCOMING,
    CURRENT,
    DUE,
    ENDED
}
