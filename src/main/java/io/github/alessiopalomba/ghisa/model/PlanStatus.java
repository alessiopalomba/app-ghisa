package io.github.alessiopalomba.ghisa.model;

/** A plan is active until the user makes a new one or the last phase ends; only one is active at a time. */
public enum PlanStatus {
    ACTIVE,
    ENDED
}
