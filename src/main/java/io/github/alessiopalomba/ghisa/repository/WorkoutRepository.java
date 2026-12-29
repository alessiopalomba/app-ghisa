package io.github.alessiopalomba.ghisa.repository;

import io.github.alessiopalomba.ghisa.model.Workout;
import io.github.alessiopalomba.ghisa.model.WorkoutId;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

/** Tables {@code workout} and {@code workout_set}. */
public interface WorkoutRepository extends JpaRepository<Workout, WorkoutId> {

    @EntityGraph(attributePaths = "sets")
    List<Workout> findByIdUserIdOrderByStartTimeAscIdIdAsc(UUID userId);
}
