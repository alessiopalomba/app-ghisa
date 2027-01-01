package io.github.alessiopalomba.ghisa.repository.week;

import io.github.alessiopalomba.ghisa.model.UserItemId;
import io.github.alessiopalomba.ghisa.model.week.Run;
import io.github.alessiopalomba.ghisa.repository.LockingRepository;
import java.util.List;
import java.util.UUID;

public interface RunRepository extends LockingRepository<Run, UserItemId> {

    List<Run> findByIdUserIdOrderByDateAscIdIdAsc(UUID userId);
}
