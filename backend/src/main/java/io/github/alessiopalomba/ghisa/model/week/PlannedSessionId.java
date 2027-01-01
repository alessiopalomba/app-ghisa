package io.github.alessiopalomba.ghisa.model.week;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.time.LocalDate;
import java.util.UUID;

@Embeddable
public record PlannedSessionId(
        @Column(name = "user_id") UUID userId,
        @Column(name = "id") UUID id,
        @Column(name = "valid_from") LocalDate validFrom) {}
