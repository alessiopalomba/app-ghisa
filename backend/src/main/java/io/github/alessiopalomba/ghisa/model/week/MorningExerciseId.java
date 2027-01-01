package io.github.alessiopalomba.ghisa.model.week;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.util.UUID;

@Embeddable
public record MorningExerciseId(
        @Column(name = "user_id") UUID userId,
        @Column(name = "position") int position) {}
