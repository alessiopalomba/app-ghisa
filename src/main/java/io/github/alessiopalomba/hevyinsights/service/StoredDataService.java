package io.github.alessiopalomba.hevyinsights.service;

import io.github.alessiopalomba.hevyinsights.config.HevyInsightsProperties;
import io.github.alessiopalomba.hevyinsights.model.HevyResourceKind;
import io.github.alessiopalomba.hevyinsights.model.HevyResourceRaw;
import io.github.alessiopalomba.hevyinsights.model.HevyWorkoutRaw;
import io.github.alessiopalomba.hevyinsights.repository.HevyResourceRawRepository;
import io.github.alessiopalomba.hevyinsights.repository.HevyWorkoutRawRepository;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Gives out the original Hevy JSON we stored for the user, without what Hevy no longer has. */
@Service
public class StoredDataService {

    private final HevyWorkoutRawRepository workouts;
    private final HevyResourceRawRepository resources;
    private final UUID userId;

    public StoredDataService(HevyWorkoutRawRepository workouts, HevyResourceRawRepository resources,
            HevyInsightsProperties properties) {
        this.workouts = workouts;
        this.resources = resources;
        this.userId = properties.userId();
    }

    @Transactional(readOnly = true)
    public List<String> workoutJson() {
        return workouts.findByIdUserIdAndDeletedAtIsNull(userId).stream().map(HevyWorkoutRaw::payload).toList();
    }

    @Transactional(readOnly = true)
    public List<String> resourceJson(HevyResourceKind kind) {
        return resources.findByIdUserIdAndIdKindAndDeletedAtIsNull(userId, kind).stream()
                .map(HevyResourceRaw::payload).toList();
    }
}