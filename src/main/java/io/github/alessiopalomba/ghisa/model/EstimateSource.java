package io.github.alessiopalomba.ghisa.model;

/** Who set the recovery estimate: the doctor (typed by the user) or Claude (general, not medical). */
public enum EstimateSource {
    DOCTOR,
    CLAUDE
}
