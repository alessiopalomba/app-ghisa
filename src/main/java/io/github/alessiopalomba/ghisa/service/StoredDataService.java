package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.security.CurrentUser;
import io.github.alessiopalomba.ghisa.model.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.HevyResourceRaw;
import io.github.alessiopalomba.ghisa.model.HevyResourceRawId;
import io.github.alessiopalomba.ghisa.model.HevyWorkoutRaw;
import io.github.alessiopalomba.ghisa.repository.HevyResourceRawRepository;
import io.github.alessiopalomba.ghisa.repository.HevyWorkoutRawRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Gives out the original Hevy JSON we stored for the user, without what Hevy no longer has. */
@Service
public class StoredDataService {

    private final HevyWorkoutRawRepository workouts;
    private final HevyResourceRawRepository resources;
    private final CurrentUser currentUser;

    public StoredDataService(HevyWorkoutRawRepository workouts, HevyResourceRawRepository resources,
            CurrentUser currentUser) {
        this.workouts = workouts;
        this.resources = resources;
        this.currentUser = currentUser;
    }

    @Transactional(readOnly = true)
    public List<String> workoutJson() {
        return workouts.findByIdUserIdAndDeletedAtIsNull(currentUser.id()).stream().map(HevyWorkoutRaw::payload).toList();
    }

    /** One stored resource by its Hevy id, as Hevy sent it; empty if we do not have it (or Hevy deleted it). */
    @Transactional(readOnly = true)
    public Optional<String> resourceJson(HevyResourceKind kind, String hevyId) {
        return resources.findById(new HevyResourceRawId(currentUser.id(), kind, hevyId)).filter(r -> r.deletedAt() == null)
                .map(HevyResourceRaw::payload);
    }

    @Transactional(readOnly = true)
    public List<String> resourceJson(HevyResourceKind kind) {
        return resources.findByIdUserIdAndIdKindAndDeletedAtIsNull(currentUser.id(), kind).stream()
                .map(HevyResourceRaw::payload).toList();
    }
}