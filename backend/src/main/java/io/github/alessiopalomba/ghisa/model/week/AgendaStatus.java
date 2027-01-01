package io.github.alessiopalomba.ghisa.model.week;

/** Where a planned session stands on its day; {@code MOVED} is a missed strength session that goes on. */
public enum AgendaStatus {
    PENDING,
    DONE,
    SKIPPED,
    MOVED
}
