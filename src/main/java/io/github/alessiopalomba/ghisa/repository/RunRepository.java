package io.github.alessiopalomba.ghisa.repository;

import io.github.alessiopalomba.ghisa.model.Run;
import io.github.alessiopalomba.ghisa.model.UserItemId;
import java.util.List;
import java.util.UUID;

public interface RunRepository extends LockingRepository<Run, UserItemId> {

    List<Run> findByIdUserIdOrderByDateAscIdIdAsc(UUID userId);
}
