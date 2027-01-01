package io.github.alessiopalomba.ghisa.service.hevy;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.model.hevy.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.hevy.HevyResourceRaw;
import io.github.alessiopalomba.ghisa.model.hevy.HevyResourceRawId;
import io.github.alessiopalomba.ghisa.model.hevy.HevyWorkoutRaw;
import io.github.alessiopalomba.ghisa.repository.hevy.HevyResourceRawRepository;
import io.github.alessiopalomba.ghisa.repository.hevy.HevyWorkoutRawRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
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

    private final UUID ownerId;

    public StoredDataService(
            HevyWorkoutRawRepository workouts,
            HevyResourceRawRepository resources,
            CurrentUser currentUser,
            GhisaProperties properties) {
        this.ownerId = properties.userId();
        this.workouts = workouts;
        this.resources = resources;
        this.currentUser = currentUser;
    }

    @Transactional(readOnly = true)
    public List<String> workoutJson() {
        return workouts.findByIdUserIdAndDeletedAtIsNull(currentUser.id()).stream()
                .map(HevyWorkoutRaw::payload)
                .toList();
    }

    /** One stored resource by its Hevy id, as Hevy sent it; empty if we do not have it (or Hevy deleted it). */
    @Transactional(readOnly = true)
    public Optional<String> resourceJson(HevyResourceKind kind, String hevyId) {
        return resources
                .findById(new HevyResourceRawId(currentUser.id(), kind, hevyId))
                .filter(r -> r.deletedAt() == null)
                .map(HevyResourceRaw::payload);
    }

    /**
     * The exercise templates of the owner of the app, the administrator, whose sync brings the catalogue. Includes
     * their custom ones: whoever shows them to someone else must leave those out.
     */
    @Transactional(readOnly = true)
    public List<String> ownerTemplateJson() {
        return resources.findByIdUserIdAndIdKindAndDeletedAtIsNull(ownerId, HevyResourceKind.EXERCISE_TEMPLATE).stream()
                .map(HevyResourceRaw::payload)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<String> resourceJson(HevyResourceKind kind) {
        return resources.findByIdUserIdAndIdKindAndDeletedAtIsNull(currentUser.id(), kind).stream()
                .map(HevyResourceRaw::payload)
                .toList();
    }
}
