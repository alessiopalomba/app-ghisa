package io.github.alessiopalomba.ghisa.repository;

import io.github.alessiopalomba.ghisa.model.OwnRoutine;
import io.github.alessiopalomba.ghisa.model.OwnRoutineId;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OwnRoutineRepository extends JpaRepository<OwnRoutine, OwnRoutineId> {

    List<OwnRoutine> findByIdUserIdOrderByTitleAscIdIdAsc(UUID userId);

    /** Waits for whoever holds the same key; freed at the end of the transaction. Works before the row exists. */
    @Query(
            value = "SELECT 1 FROM (SELECT pg_advisory_xact_lock(hashtextextended(:key, 0))) AS held",
            nativeQuery = true)
    int lock(@Param("key") String key);
}
