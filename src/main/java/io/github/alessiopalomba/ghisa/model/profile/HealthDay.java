package io.github.alessiopalomba.ghisa.model.profile;

import io.github.alessiopalomba.ghisa.model.dto.profile.HealthDayDto;
import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

/** What the phone sent for one day (table {@code health_day}, ADR 0041). */
@Entity
@Table(name = "health_day")
public class HealthDay {

    @EmbeddedId
    private HealthDayId id;

    @Column(name = "weight_kg")
    private Double weightKg;

    @Column(name = "sleep_minutes")
    private Integer sleepMinutes;

    /** For JPA only. */
    protected HealthDay() {}

    public HealthDay(HealthDayId id) {
        this.id = id;
    }

    /** The values are already validated; a value the phone did not send stays as it was. */
    public void apply(HealthDayDto day) {
        if (day.weightKg() != null) {
            weightKg = day.weightKg();
        }
        if (day.sleepMinutes() != null) {
            sleepMinutes = day.sleepMinutes();
        }
    }

    public HealthDayDto toDto() {
        return new HealthDayDto(id.date(), weightKg, sleepMinutes);
    }
}
