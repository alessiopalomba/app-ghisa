package io.github.alessiopalomba.ghisa.repository.routines;

import io.github.alessiopalomba.ghisa.model.routines.RoutineArchive;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** Database access to the archived routines. */
public interface RoutineArchiveRepository extends JpaRepository<RoutineArchive, UUID> {

    List<RoutineArchive> findByUserIdOrderByArchivedAtDescTitleAsc(UUID userId);

    Optional<RoutineArchive> findByUserIdAndRoutineId(UUID userId, String routineId);
}
