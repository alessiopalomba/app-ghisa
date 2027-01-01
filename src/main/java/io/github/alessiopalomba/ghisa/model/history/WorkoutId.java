package io.github.alessiopalomba.ghisa.model.history;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.util.Objects;
import java.util.UUID;

/** Primary key of {@link Workout}: the phone makes the id, so two users may send the same one. */
@Embeddable
public record WorkoutId(
        @Column(name = "user_id") UUID userId,
        @Column(name = "id") UUID id) {

    public WorkoutId {
        Objects.requireNonNull(userId, "userId");
        Objects.requireNonNull(id, "id");
    }
}
