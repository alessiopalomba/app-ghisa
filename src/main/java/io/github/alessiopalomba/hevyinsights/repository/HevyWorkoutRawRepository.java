package io.github.alessiopalomba.hevyinsights.repository;

import io.github.alessiopalomba.hevyinsights.model.HevyWorkoutRaw;
import io.github.alessiopalomba.hevyinsights.model.HevyWorkoutRawId;
import org.springframework.data.jpa.repository.JpaRepository;

/** Table {@code hevy_workout_raw}. */
public interface HevyWorkoutRawRepository extends JpaRepository<HevyWorkoutRaw, HevyWorkoutRawId> {
}
