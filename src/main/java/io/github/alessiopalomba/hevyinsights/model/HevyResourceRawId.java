package io.github.alessiopalomba.hevyinsights.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import java.util.Objects;
import java.util.UUID;

/** Primary key of {@link HevyResourceRaw}: the same Hevy id may exist for different users and kinds. */
@Embeddable
public record HevyResourceRawId(
        @Column(name = "user_id") UUID userId,
        @Enumerated(EnumType.STRING) @Column(name = "kind") HevyResourceKind kind,
        @Column(name = "hevy_id") String hevyId) {

    public HevyResourceRawId {
        Objects.requireNonNull(userId, "userId");
        Objects.requireNonNull(kind, "kind");
        Objects.requireNonNull(hevyId, "hevyId");
    }
}
