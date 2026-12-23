package io.github.alessiopalomba.hevyinsights.repository;

import io.github.alessiopalomba.hevyinsights.model.HevyWorkoutRaw;
import io.github.alessiopalomba.hevyinsights.model.HevyWorkoutRawId;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** Table {@code hevy_workout_raw}. */
public interface HevyWorkoutRawRepository extends JpaRepository<HevyWorkoutRaw, HevyWorkoutRawId> {

    /** The workouts that still exist on Hevy. */
    List<HevyWorkoutRaw> findByIdUserIdAndDeletedAtIsNull(UUID userId);
}