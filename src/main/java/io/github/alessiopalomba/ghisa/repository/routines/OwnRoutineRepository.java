package io.github.alessiopalomba.ghisa.repository.routines;

import io.github.alessiopalomba.ghisa.model.routines.OwnRoutine;
import io.github.alessiopalomba.ghisa.model.routines.OwnRoutineId;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OwnRoutineRepository extends JpaRepository<OwnRoutine, OwnRoutineId> {

    List<OwnRoutine> findByIdUserIdOrderByTitleAscIdIdAsc(UUID userId);

    @Modifying
    @Query("update OwnRoutine r set r.archivedAt = :at where r.id = :id")
    void setArchivedAt(OwnRoutineId id, Instant at);

    /** The import never copies that Hevy routine again. */
    @Modifying
    @Query(
            value = "INSERT INTO dismissed_hevy_routine (user_id, hevy_id) VALUES (:userId, :hevyId)"
                    + " ON CONFLICT DO NOTHING",
            nativeQuery = true)
    void dismiss(@Param("userId") UUID userId, @Param("hevyId") String hevyId);

    @Query(value = "SELECT hevy_id FROM dismissed_hevy_routine WHERE user_id = :userId", nativeQuery = true)
    List<String> dismissed(@Param("userId") UUID userId);

    /** Waits for whoever holds the same key; freed at the end of the transaction. Works before the row exists. */
    @Query(
            value = "SELECT 1 FROM (SELECT pg_advisory_xact_lock(hashtextextended(:key, 0))) AS held",
            nativeQuery = true)
    int lock(@Param("key") String key);
}
