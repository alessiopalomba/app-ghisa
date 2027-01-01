package io.github.alessiopalomba.ghisa.service.routines;

import io.github.alessiopalomba.ghisa.model.plan.PlanPhase;
import io.github.alessiopalomba.ghisa.model.week.PlannedSession;
import io.github.alessiopalomba.ghisa.repository.plan.PlanPhaseRepository;
import io.github.alessiopalomba.ghisa.repository.week.PlannedSessionRepository;
import java.time.LocalDate;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Moves every stored reference from a Hevy routine id to the id of its own copy (ADR 0036): the phases of the plans
 * and the weekly program. Past workouts are history and keep the id they were done with. A deleted routine leaves
 * both.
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

    /**
     * Drops the references to a deleted routine: it leaves the phases and, from {@code today}, the program. The days
     * before keep what was planned then.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    void unlink(UUID user, Set<String> gone, LocalDate today) {
        sessions.lock("schedule/" + user);
        for (PlannedSession session : sessions.findByIdUserId(user)) {
            if (session.validUntil() != null || !gone.contains(session.routineId())) {
                continue;
            }
            if (session.id().validFrom().isBefore(today)) {
                session.closeOn(today);
            } else {
                sessions.delete(session);
            }
        }
        for (PlanPhase phase : phases.findAllForUpdate(user)) {
            phase.removeRoutines(gone);
        }
    }
}
