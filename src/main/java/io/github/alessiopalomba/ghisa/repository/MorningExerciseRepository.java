package io.github.alessiopalomba.ghisa.repository;

import io.github.alessiopalomba.ghisa.model.MorningExercise;
import io.github.alessiopalomba.ghisa.model.MorningExerciseId;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MorningExerciseRepository extends LockingRepository<MorningExercise, MorningExerciseId> {

    List<MorningExercise> findByIdUserIdOrderByIdPositionAsc(UUID userId);

    @Modifying
    @Query("DELETE FROM MorningExercise e WHERE e.id.userId = :user")
    void deleteOf(@Param("user") UUID user);
}
