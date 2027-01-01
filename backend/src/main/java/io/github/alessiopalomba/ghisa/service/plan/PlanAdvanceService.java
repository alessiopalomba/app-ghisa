package io.github.alessiopalomba.ghisa.service.plan;

import io.github.alessiopalomba.ghisa.model.dto.plan.PhaseState;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanDto;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanPhaseDto;
import io.github.alessiopalomba.ghisa.service.routines.OwnRoutineService;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Passing on from a phase (ADR 0023, 0036): the phase is closed and its routines are archived, both or neither. */
@Service
public class PlanAdvanceService {

    private final PlanService plans;
    private final OwnRoutineService routines;

    public PlanAdvanceService(PlanService plans, OwnRoutineService routines) {
        this.plans = plans;
        this.routines = routines;
    }

    /** Returns the titles of the routines archived. A routine that a later phase also has stays in use. */
    @Transactional
    public List<String> advance(UUID planId, UUID phaseId) {
        PlanDto after = plans.closeOpenPhase(planId, phaseId);
        List<String> ids = new ArrayList<>(after.phases().stream()
                .filter(p -> p.id().equals(phaseId))
                .map(PlanPhaseDto::routineIds)
                .findFirst()
                .orElseThrow());
        after.phases().stream().filter(p -> p.state() != PhaseState.ENDED).forEach(p -> ids.removeAll(p.routineIds()));
        return routines.archive(ids);
    }
}
