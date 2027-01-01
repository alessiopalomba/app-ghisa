package io.github.alessiopalomba.ghisa.model.routines;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.util.UUID;

/** Key of {@link OwnRoutine}: the client makes the id, so it is unique only per user. */
@Embeddable
public record OwnRoutineId(
        @Column(name = "user_id") UUID userId,
        @Column(name = "id") UUID id) {}
