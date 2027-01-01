package io.github.alessiopalomba.ghisa.repository.history;

import io.github.alessiopalomba.ghisa.model.history.Workout;
import io.github.alessiopalomba.ghisa.model.history.WorkoutId;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Tables {@code workout} and {@code workout_set}. */
public interface WorkoutRepository extends JpaRepository<Workout, WorkoutId> {

    /**
     * Makes writes of one workout wait for each other until the transaction ends, also before its row exists.
     * The inner select is there because Hibernate cannot read the {@code void} the lock returns.
     */
    @Query(
            value = "SELECT 1 FROM (SELECT pg_advisory_xact_lock(hashtextextended(:key, 0))) AS locked",
            nativeQuery = true)
    int lock(@Param("key") String key);

    /** When the first workout from {@code from} on started; {@code null} without one. */
    @Query("select min(w.startTime) from Workout w where w.id.userId = :userId and w.startTime >= :from")
    Instant firstStartFrom(@Param("userId") UUID userId, @Param("from") Instant from);

    @EntityGraph(attributePaths = "sets")
    List<Workout> findByIdUserIdOrderByStartTimeAscIdIdAsc(UUID userId);
}
