package io.github.alessiopalomba.ghisa.repository.week;

import io.github.alessiopalomba.ghisa.model.week.SessionChoice;
import io.github.alessiopalomba.ghisa.model.week.SessionChoiceId;
import io.github.alessiopalomba.ghisa.repository.LockingRepository;
import java.util.List;
import java.util.UUID;

public interface SessionChoiceRepository extends LockingRepository<SessionChoice, SessionChoiceId> {

    List<SessionChoice> findByIdUserId(UUID userId);
}
