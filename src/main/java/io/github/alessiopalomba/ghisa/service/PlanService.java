package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.PlanPhase;
import io.github.alessiopalomba.ghisa.model.PlanStatus;
import io.github.alessiopalomba.ghisa.model.TrainingPlan;
import io.github.alessiopalomba.ghisa.model.dto.PhaseInputDto;
import io.github.alessiopalomba.ghisa.model.dto.PhaseState;
import io.github.alessiopalomba.ghisa.model.dto.PlanDto;
import io.github.alessiopalomba.ghisa.model.dto.PlanInputDto;
import io.github.alessiopalomba.ghisa.model.dto.PlanPhaseDto;
import io.github.alessiopalomba.ghisa.repository.PlanPhaseRepository;
import io.github.alessiopalomba.ghisa.repository.TrainingPlanRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Saves the training plan and works out the dates of its phases (ADR 0020), checking what the user sends. */
@Service
public class PlanService {

    static final int MAX_PHASES = 12;
    static final int MAX_PHASE_WEEKS = 12;
    static final int MAX_TOTAL_WEEKS = 60;
    static final int MAX_DAYS_PER_WEEK = 6;
    static final int MAX_ROUTINES_PER_PHASE = 14;
    private static final Pattern ROUTINE_ID = Pattern.compile("[A-Za-z0-9-]{1,64}");
    private static final int MAX_NAME = 120;
    private static final int MAX_PHASE_NAME = 80;
    private static final int MAX_GOAL = 200;
    private static final int MAX_NOTES = 600;

    private final TrainingPlanRepository plans;
    private final PlanPhaseRepository phases;
    private final CurrentUser currentUser;
    private final ZoneId zone;
    private final Clock clock;

    public PlanService(TrainingPlanRepository plans, PlanPhaseRepository phases, GhisaProperties properties, CurrentUser currentUser,
            Clock clock) {
        this.plans = plans;
        this.phases = phases;
        this.currentUser = currentUser;
        this.zone = properties.zone();
        this.clock = clock;
    }

    /** The plan the user follows now, if any. */
    @Transactional(readOnly = true)
    public Optional<PlanDto> active() {
        LocalDate today = today();
        return plans.findByUserIdAndStatus(currentUser.id(), PlanStatus.ACTIVE).stream().findFirst().map(plan -> toDto(plan, today));
    }

    /** Makes a new plan and ends the one that was active: it stays as history. */
    @Transactional
    public PlanDto create(PlanInputDto input) {
        LocalDate today = today();
        validate(input);
        plans.findByUserIdAndStatus(currentUser.id(), PlanStatus.ACTIVE).forEach(old -> old.end(clock.instant()));
        TrainingPlan plan = plans.save(new TrainingPlan(UUID.randomUUID(), currentUser.id(), input,
                input.startsOn() == null ? today : input.startsOn(), clock.instant()));
        int position = 0;
        for (PhaseInputDto phase : input.phases()) {
            phases.save(new PlanPhase(UUID.randomUUID(), plan.id(), currentUser.id(), position++, phase));
        }
        return toDto(plan, today);
    }

    /** Remembers a routine just made on Hevy for a phase of the active plan. */
    @Transactional
    public PlanDto addRoutine(UUID planId, UUID phaseId, String routineId) {
        if (routineId == null || !ROUTINE_ID.matcher(routineId).matches()) {
            throw new InvalidRequestException("routineId: 1-64 letters, digits or dashes");
        }
        TrainingPlan plan = plans.findByIdAndUserId(planId, currentUser.id()).orElseThrow(() -> new ResourceNotFoundException("No plan " + planId));
        PlanPhase phase = phases.findByIdAndPlanIdAndUserId(phaseId, planId, currentUser.id())
                .orElseThrow(() -> new ResourceNotFoundException("No phase " + phaseId));
        if (phase.routineIds().size() >= MAX_ROUTINES_PER_PHASE && !phase.routineIds().contains(routineId)) {
            throw new InvalidRequestException("A phase holds at most " + MAX_ROUTINES_PER_PHASE + " routines");
        }
        phase.addRoutine(routineId);
        return toDto(plan, today());
    }

    private PlanDto toDto(TrainingPlan plan, LocalDate today) {
        List<PlanPhaseDto> list = new ArrayList<>();
        LocalDate start = plan.startsOn();
        for (PlanPhase phase : phases.findByPlanIdAndUserIdOrderByPositionAsc(plan.id(), currentUser.id())) {
            LocalDate end = start.plusWeeks(phase.weeks()).minusDays(1);
            PhaseState state = today.isBefore(start) ? PhaseState.UPCOMING : today.isAfter(end) ? PhaseState.ENDED : PhaseState.CURRENT;
            list.add(new PlanPhaseDto(phase.id(), phase.position(), phase.kind(), phase.name(), phase.weeks(), phase.notes(), start, end,
                    state, (int) java.time.temporal.ChronoUnit.DAYS.between(today, end), phase.routineIds()));
            start = end.plusDays(1);
        }
        return new PlanDto(plan.id(), plan.name(), plan.goal(), plan.daysPerWeek(), plan.startsOn(), start.minusDays(1), plan.status(), list);
    }

    private static void validate(PlanInputDto input) {
        if (input == null || input.name() == null || input.name().isBlank() || input.name().length() > MAX_NAME) {
            throw new InvalidRequestException("name: between 1 and " + MAX_NAME + " characters");
        }
        if (input.goal() != null && input.goal().length() > MAX_GOAL) {
            throw new InvalidRequestException("goal: at most " + MAX_GOAL + " characters");
        }
        if (input.daysPerWeek() == null || input.daysPerWeek() < 1 || input.daysPerWeek() > MAX_DAYS_PER_WEEK) {
            throw new InvalidRequestException("daysPerWeek: between 1 and " + MAX_DAYS_PER_WEEK);
        }
        if (input.phases() == null || input.phases().isEmpty() || input.phases().size() > MAX_PHASES) {
            throw new InvalidRequestException("phases: between 1 and " + MAX_PHASES);
        }
        int total = 0;
        for (PhaseInputDto phase : input.phases()) {
            if (phase == null || phase.kind() == null || phase.name() == null || phase.name().isBlank()
                    || phase.name().length() > MAX_PHASE_NAME || phase.weeks() == null || phase.weeks() < 1
                    || phase.weeks() > MAX_PHASE_WEEKS || (phase.notes() != null && phase.notes().length() > MAX_NOTES)) {
                throw new InvalidRequestException("phases: each one needs a kind, a name (1-" + MAX_PHASE_NAME + " characters) and 1-"
                        + MAX_PHASE_WEEKS + " weeks");
            }
            total += phase.weeks();
        }
        if (total > MAX_TOTAL_WEEKS) {
            throw new InvalidRequestException("phases: at most " + MAX_TOTAL_WEEKS + " weeks in all");
        }
    }

    private LocalDate today() {
        return LocalDate.now(clock.withZone(zone));
    }
}
