package io.github.alessiopalomba.hevyinsights.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class HevyResourceRawTests {

    private static final Instant T1 = Instant.parse("2026-11-01T10:00:00Z");
    private static final Instant T2 = Instant.parse("2026-11-02T10:00:00Z");
    private static final Instant UPDATED = Instant.parse("2026-10-01T10:00:00Z");

    private final HevyResourceRawId id = new HevyResourceRawId(UUID.randomUUID(), HevyResourceKind.ROUTINE, "r-1");

    @Test
    void replaceWithTakesTheNewVersionAndUndoesADeletion() {
        HevyResourceRaw resource = new HevyResourceRaw(id, "{\"v\":1}", null, T1);
        resource.markDeleted(T1);

        resource.replaceWith("{\"v\":2}", UPDATED, T2);

        assertThat(resource.payload()).isEqualTo("{\"v\":2}");
        assertThat(resource.hevyUpdatedAt()).isEqualTo(UPDATED);
        assertThat(resource.syncedAt()).isEqualTo(T2);
        assertThat(resource.deletedAt()).isNull();
        assertThat(resource.id()).isEqualTo(id);
    }

    @Test
    void firstDeletionTimeIsKept() {
        HevyResourceRaw resource = new HevyResourceRaw(id, "{}", null, T1);

        resource.markDeleted(T1);
        resource.markDeleted(T2);

        assertThat(resource.deletedAt()).isEqualTo(T1);
    }

    @Test
    void idRejectsMissingParts() {
        assertThatThrownBy(() -> new HevyResourceRawId(null, HevyResourceKind.ROUTINE, "r"))
                .isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> new HevyResourceRawId(UUID.randomUUID(), null, "r"))
                .isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> new HevyResourceRawId(UUID.randomUUID(), HevyResourceKind.ROUTINE, null))
                .isInstanceOf(NullPointerException.class);
    }
}
