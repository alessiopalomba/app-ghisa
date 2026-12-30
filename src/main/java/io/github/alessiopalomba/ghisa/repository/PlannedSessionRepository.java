package io.github.alessiopalomba.ghisa.repository;

import io.github.alessiopalomba.ghisa.model.PlannedSession;
import io.github.alessiopalomba.ghisa.model.PlannedSessionId;
import java.util.List;
import java.util.UUID;

public interface PlannedSessionRepository extends LockingRepository<PlannedSession, PlannedSessionId> {

    List<PlannedSession> findByIdUserId(UUID userId);
}
