package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.exception.WorkoutConflictException;
import io.github.alessiopalomba.ghisa.model.HevyWorkoutRawId;
import io.github.alessiopalomba.ghisa.model.Workout;
import io.github.alessiopalomba.ghisa.model.WorkoutId;
import io.github.alessiopalomba.ghisa.model.WorkoutSource;
import io.github.alessiopalomba.ghisa.model.dto.OwnWorkoutDto;
import io.github.alessiopalomba.ghisa.model.dto.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.repository.HevyWorkoutRawRepository;
import io.github.alessiopalomba.ghisa.repository.WorkoutRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import java.time.Clock;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The current user's workouts recorded in Ghisa (ADR 0028): writes, export and the union with the imported ones. */
@Service
public class OwnWorkoutService {

    private final RowQuota quota;
    private final WorkoutRepository workouts;
    private final HevyWorkoutRawRepository imported;
    private final CurrentUser currentUser;
    private final Clock clock;

    public OwnWorkoutService(
            WorkoutRepository workouts,
            HevyWorkoutRawRepository imported,
            CurrentUser currentUser,
            Clock clock,
            RowQuota quota) {
        this.quota = quota;
        this.workouts = workouts;
        this.imported = imported;
        this.currentUser = currentUser;
        this.clock = clock;
    }

    /** Creates the workout or replaces the whole of it: sending it again changes nothing. */
    @Transactional
    public WorkoutDetailsDto save(UUID id, OwnWorkoutDto content) {
        WorkoutValidator.validate(content, clock.instant());
        if (imported.existsById(new HevyWorkoutRawId(currentUser.id(), id.toString()))) {
            throw new WorkoutConflictException("Workout " + id + " was imported from Hevy");
        }
        WorkoutId key = locked(id);
        Workout workout = workouts.findById(key)
                .map(stored -> {
                    stored.replace(content);
                    return stored;
                })
                .orElseGet(() -> {
                    quota.requireRoomFor(RowQuota.Kind.WORKOUTS);
                    return workouts.save(new Workout(key, content));
                });
        return details(workout.toDto());
    }

    @Transactional
    public void delete(UUID id) {
        Workout workout = workouts.findById(locked(id))
                .orElseThrow(() -> new ResourceNotFoundException("No Ghisa workout " + id));
        workouts.delete(workout);
    }

    /** Oldest first. */
    @Transactional(readOnly = true)
    public List<OwnWorkoutDto> export() {
        return workouts.findByIdUserIdOrderByStartTimeAscIdIdAsc(currentUser.id()).stream()
                .map(Workout::toDto)
                .toList();
    }

    /** The given imported workouts plus the Ghisa ones, without the duplicates. */
    @Transactional(readOnly = true)
    public List<WorkoutDetailsDto> mergedWith(List<WorkoutDetailsDto> importedWorkouts) {
        return WorkoutUnion.of(
                importedWorkouts,
                workouts.findByIdUserIdOrderByStartTimeAscIdIdAsc(currentUser.id()).stream()
                        .map(workout -> details(workout.toDto()))
                        .toList());
    }

    /** The key of the user's workout, after waiting for whoever else is writing it. */
    private WorkoutId locked(UUID id) {
        WorkoutId key = new WorkoutId(currentUser.id(), id);
        workouts.lock(key.userId() + "/" + key.id());
        return key;
    }

    private static WorkoutDetailsDto details(OwnWorkoutDto workout) {
        return new WorkoutDetailsDto(
                workout.id().toString(),
                workout.title(),
                workout.routineId(),
                workout.startTime(),
                workout.endTime(),
                workout.sets(),
                WorkoutSource.GHISA);
    }
}
