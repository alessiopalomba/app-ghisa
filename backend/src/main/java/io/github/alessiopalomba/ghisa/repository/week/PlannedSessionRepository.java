package io.github.alessiopalomba.ghisa.repository.week;

import io.github.alessiopalomba.ghisa.model.week.PlannedSession;
import io.github.alessiopalomba.ghisa.model.week.PlannedSessionId;
import io.github.alessiopalomba.ghisa.repository.LockingRepository;
import java.util.List;
import java.util.UUID;

public interface PlannedSessionRepository extends LockingRepository<PlannedSession, PlannedSessionId> {

    List<PlannedSession> findByIdUserId(UUID userId);
}
