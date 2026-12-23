package io.github.alessiopalomba.hevyinsights.service;

import io.github.alessiopalomba.hevyinsights.config.HevyInsightsProperties;
import io.github.alessiopalomba.hevyinsights.model.HevyResourceKind;
import io.github.alessiopalomba.hevyinsights.model.HevyResourceRaw;
import io.github.alessiopalomba.hevyinsights.model.HevyResourceRawId;
import io.github.alessiopalomba.hevyinsights.model.dto.HevyResourceDto;
import io.github.alessiopalomba.hevyinsights.repository.HevyResourceRawRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Keeps the local copy of Hevy's reference data (routines, body measurements, exercise templates; ADR 0015).
 * Hevy has no change events for them, so each sync hands over the complete current set: new and changed
 * items are stored, items Hevy no longer returns are marked deleted.
 */
@Service
public class HevyResourceSyncService {

    private final HevyResourceRawRepository resources;
    private final Clock clock;
    private final UUID userId;

    public HevyResourceSyncService(HevyResourceRawRepository resources, Clock clock,
            HevyInsightsProperties properties) {
        this.resources = resources;
        this.clock = clock;
        this.userId = properties.userId();
    }

    @Transactional
    public void replaceAll(HevyResourceKind kind, List<HevyResourceDto> current) {
        Instant now = clock.instant();
        Map<String, HevyResourceRaw> stored = resources.findByIdUserIdAndIdKind(userId, kind).stream()
                .collect(Collectors.toMap(resource -> resource.id().hevyId(), Function.identity()));
        Set<String> returned = new HashSet<>();
        for (HevyResourceDto item : current) {
            returned.add(item.id());
            HevyResourceRaw existing = stored.get(item.id());
            if (existing != null) {
                existing.replaceWith(item.rawJson(), item.updatedAt(), now);
            } else {
                resources.save(new HevyResourceRaw(new HevyResourceRawId(userId, kind, item.id()),
                        item.rawJson(), item.updatedAt(), now));
            }
        }
        stored.forEach((id, resource) -> {
            if (!returned.contains(id)) {
                resource.markDeleted(now);
            }
        });
    }
}
