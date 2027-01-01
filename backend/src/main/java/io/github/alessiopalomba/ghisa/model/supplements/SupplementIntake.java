package io.github.alessiopalomba.ghisa.model.supplements;

import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

/** A supplement taken on a day (table {@code supplement_intake}, ADR 0031). */
@Entity
@Table(name = "supplement_intake")
public class SupplementIntake {

    @EmbeddedId
    private SupplementIntakeId id;

    /** For JPA only. */
    protected SupplementIntake() {}

    public SupplementIntake(SupplementIntakeId id) {
        this.id = id;
    }

    public SupplementIntakeId id() {
        return id;
    }
}
