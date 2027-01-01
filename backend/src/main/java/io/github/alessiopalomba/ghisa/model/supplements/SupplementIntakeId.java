package io.github.alessiopalomba.ghisa.model.supplements;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.time.LocalDate;
import java.util.UUID;

@Embeddable
public record SupplementIntakeId(
        @Column(name = "user_id") UUID userId,
        @Column(name = "supplement_id") UUID supplementId,
        @Column(name = "date") LocalDate date) {}
