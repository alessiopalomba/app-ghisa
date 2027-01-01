package io.github.alessiopalomba.ghisa.model.profile;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.time.LocalDate;
import java.util.UUID;

@Embeddable
public record HealthDayId(
        @Column(name = "user_id") UUID userId,
        @Column(name = "date") LocalDate date) {}
