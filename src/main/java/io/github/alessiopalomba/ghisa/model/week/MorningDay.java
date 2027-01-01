package io.github.alessiopalomba.ghisa.model.week;

import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

/** A day the morning routine was done (table {@code morning_done}, ADR 0033). */
@Entity
@Table(name = "morning_done")
public class MorningDay {

    @EmbeddedId
    private MorningDayId id;

    /** For JPA only. */
    protected MorningDay() {}

    public MorningDay(MorningDayId id) {
        this.id = id;
    }

    public MorningDayId id() {
        return id;
    }
}
