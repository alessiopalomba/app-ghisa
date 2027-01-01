package io.github.alessiopalomba.ghisa.model.supplements;

import io.github.alessiopalomba.ghisa.model.UserItemId;
import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementDto;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

/** A supplement the user takes (table {@code supplement}, ADR 0031); the dose is the daily total. */
@Entity
@Table(name = "supplement")
public class Supplement {

    @EmbeddedId
    private UserItemId id;

    private String name;
    private String catalogKey;
    private Double doseAmount;

    @Enumerated(EnumType.STRING)
    private DoseUnit doseUnit;

    private String timing;
    private String notes;
    private boolean active;

    /** For JPA only. */
    protected Supplement() {}

    public Supplement(UserItemId id) {
        this.id = id;
    }

    public void apply(SupplementDto input) {
        name = input.name();
        catalogKey = input.catalogKey();
        doseAmount = input.doseAmount();
        doseUnit = input.doseUnit();
        timing = blankToNull(input.timing());
        notes = blankToNull(input.notes());
        active = input.active() == null || input.active();
    }

    /** Without a warning: that depends on the user's other supplements. */
    public SupplementDto toDto() {
        return new SupplementDto(id.id(), name, catalogKey, doseAmount, doseUnit, timing, notes, active, null);
    }

    private static String blankToNull(String text) {
        return text == null || text.isBlank() ? null : text;
    }
}
