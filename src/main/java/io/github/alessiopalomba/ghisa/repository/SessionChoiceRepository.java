package io.github.alessiopalomba.ghisa.repository;

import io.github.alessiopalomba.ghisa.model.SessionChoice;
import io.github.alessiopalomba.ghisa.model.SessionChoiceId;
import java.util.List;
import java.util.UUID;

public interface SessionChoiceRepository extends LockingRepository<SessionChoice, SessionChoiceId> {

    List<SessionChoice> findByIdUserId(UUID userId);
}
