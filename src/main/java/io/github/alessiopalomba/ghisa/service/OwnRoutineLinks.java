package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.model.PlanPhase;
import io.github.alessiopalomba.ghisa.model.PlannedSession;
import io.github.alessiopalomba.ghisa.repository.PlanPhaseRepository;
import io.github.alessiopalomba.ghisa.repository.PlannedSessionRepository;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Moves every stored reference from a Hevy routine id to the id of its own copy (ADR 0036): the phases of the plans
 * and the weekly program. Past workouts are history and keep the id they were done with.
 */
@Component
class OwnRoutineLinks {

    private final PlanPhaseRepository phases;
    private final PlannedSessionRepository sessions;

    OwnRoutineLinks(PlanPhaseRepository phases, PlannedSessionRepository sessions) {
        this.phases = phases;
        this.sessions = sessions;
    }

    /** {@code copies}: Hevy id to own id. Changes nothing the second time. */
    @Transactional(propagation = Propagation.MANDATORY)
    void relink(UUID user, Map<String, String> copies) {
        // The same lock as a save of the program, or one of the two would be lost.
        sessions.lock("schedule/" + user);
        for (PlannedSession session : sessions.findByIdUserId(user)) {
            session.relink(copies);
        }
        for (PlanPhase phase : phases.findAllForUpdate(user)) {
            phase.relink(copies);
        }
    }
}
