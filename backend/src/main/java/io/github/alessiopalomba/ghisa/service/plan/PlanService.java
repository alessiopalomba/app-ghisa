package io.github.alessiopalomba.ghisa.service.plan;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.dto.plan.PhaseInputDto;
import io.github.alessiopalomba.ghisa.model.dto.plan.PhaseState;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanDto;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanInputDto;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanPhaseDto;
import io.github.alessiopalomba.ghisa.model.plan.PlanPhase;
import io.github.alessiopalomba.ghisa.model.plan.PlanStatus;
import io.github.alessiopalomba.ghisa.model.plan.TrainingPlan;
import io.github.alessiopalomba.ghisa.repository.history.WorkoutRepository;
import io.github.alessiopalomba.ghisa.repository.plan.PlanPhaseRepository;
import io.github.alessiopalomba.ghisa.repository.plan.TrainingPlanRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import io.github.alessiopalomba.ghisa.service.account.RowQuota;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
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

    public static final int MAX_PHASES = 12;
    public static final int MAX_PHASE_WEEKS = 12;
    public static final int MAX_TOTAL_WEEKS = 60;
    public static final int MAX_DAYS_PER_WEEK = 6;
    static final int MAX_ROUTINES_PER_PHASE = 14;
    private static final Pattern ROUTINE_ID = Pattern.compile("[A-Za-z0-9-]{1,64}");
    private static final int MAX_NAME = 120;
    private static final int MAX_PHASE_NAME = 80;
    private static final int MAX_GOAL = 200;
    private static final int MAX_NOTES = 600;

    private final RowQuota quota;
    private final TrainingPlanRepository plans;
    private final PlanPhaseRepository phases;
    private final WorkoutRepository workouts;
    private final CurrentUser currentUser;
    private final ZoneId zone;
    private final Clock clock;

    public PlanService(
            TrainingPlanRepository plans,
            PlanPhaseRepository phases,
            GhisaProperties properties,
            CurrentUser currentUser,
            Clock clock,
            RowQuota quota,
            WorkoutRepository workouts) {
        this.workouts = workouts;
        this.quota = quota;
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
        return plans.findByUserIdAndStatus(currentUser.id(), PlanStatus.ACTIVE).stream()
                .findFirst()
                .map(plan -> toDto(plan, today));
    }

    /**
     * Locks every phase before anything reads it, so what is written back is not older than a change made meanwhile:
     * an already loaded phase is not read again when locked later.
     */
    @Transactional
    public void lockPhases() {
        phases.findAllForUpdate(currentUser.id());
    }

    /** Makes a new plan and ends the one that was active: it stays as history. */
    @Transactional
    public PlanDto create(PlanInputDto input) {
        LocalDate today = today();
        validate(input);
        quota.requireRoomFor(RowQuota.Kind.PLANS);
        plans.findByUserIdAndStatus(currentUser.id(), PlanStatus.ACTIVE).forEach(old -> old.end(clock.instant()));
        TrainingPlan plan = plans.save(new TrainingPlan(
                UUID.randomUUID(),
                currentUser.id(),
                input,
                input.startsOn() == null ? today : input.startsOn(),
                clock.instant()));
        int position = 0;
        for (PhaseInputDto phase : input.phases()) {
            phases.save(new PlanPhase(UUID.randomUUID(), plan.id(), currentUser.id(), position++, phase));
        }
        return toDto(plan, today);
    }

    /** The weekly goal of the active plan; nothing else changes. */
    @Transactional
    public void setDaysPerWeek(int days) {
        if (days < 1 || days > MAX_DAYS_PER_WEEK) {
            throw new InvalidRequestException("daysPerWeek: between 1 and " + MAX_DAYS_PER_WEEK);
        }
        plans.findByUserIdAndStatus(currentUser.id(), PlanStatus.ACTIVE)
                .forEach(plan -> plan.retarget(days, clock.instant()));
    }

    /** Remembers a routine just made for a phase of the active plan. */
    @Transactional
    public PlanDto addRoutine(UUID planId, UUID phaseId, String routineId) {
        if (routineId == null || !ROUTINE_ID.matcher(routineId).matches()) {
            throw new InvalidRequestException("routineId: 1-64 letters, digits or dashes");
        }
        TrainingPlan plan = plans.findByIdAndUserId(planId, currentUser.id())
                .orElseThrow(() -> new ResourceNotFoundException("No plan " + planId));
        PlanPhase phase = phases.findForUpdate(phaseId, planId, currentUser.id())
                .orElseThrow(() -> new ResourceNotFoundException("No phase " + phaseId));
        if (phase.routineIds().size() >= MAX_ROUTINES_PER_PHASE
                && !phase.routineIds().contains(routineId)) {
            throw new InvalidRequestException("Una fase può avere al massimo " + MAX_ROUTINES_PER_PHASE + " schede.");
        }
        phase.addRoutine(routineId);
        return toDto(plan, today());
    }

    /** The routines made now take the place of those the phase had; none is deleted. */
    @Transactional
    public void replaceRoutines(UUID planId, UUID phaseId, List<String> routineIds) {
        PlanPhase phase = phases.findForUpdate(phaseId, planId, currentUser.id())
                .orElseThrow(() -> new ResourceNotFoundException("No phase " + phaseId));
        phase.removeRoutines(phase.routineIds().stream()
                .filter(id -> !routineIds.contains(id))
                .toList());
        routineIds.forEach(phase::addRoutine);
    }

    /** The weeks of this phase, not closed yet, start with its first workout. */
    @Transactional
    public void countFromFirstWorkout(UUID planId, UUID phaseId) {
        phases.findForUpdate(phaseId, planId, currentUser.id())
                .orElseThrow(() -> new ResourceNotFoundException("No phase " + phaseId))
                .countFromFirstWorkout();
    }

    /** Deletes the plan and its phases from Ghisa. The routines made for it and the archived copies are kept. */
    @Transactional
    public void delete(UUID planId) {
        TrainingPlan plan = plans.findByIdAndUserId(planId, currentUser.id())
                .orElseThrow(() -> new ResourceNotFoundException("No plan " + planId));
        phases.deleteAll(phases.findByPlanIdAndUserIdOrderByPositionAsc(planId, currentUser.id()));
        plans.delete(plan);
    }

    /**
     * Confirms passing on from the phase being followed (ADR 0023): it ends today, the next one starts tomorrow. Only a phase in
     * progress or due can be closed; closing the last one ends the plan.
     */
    @Transactional
    public PlanDto closeOpenPhase(UUID planId, UUID phaseId) {
        LocalDate today = today();
        OpenPhase open = openPhase(planId, phaseId, today);
        open.phase().close(today);
        if (open.dto().position()
                == phases.findByPlanIdAndUserIdOrderByPositionAsc(planId, currentUser.id())
                                .size()
                        - 1) {
            open.plan().end(clock.instant());
        }
        return toDto(open.plan(), today);
    }

    /**
     * Puts the change of phase off: the phase gets the fewest weeks that leave it at least one more week from today.
     * {@code weeks} is the length the user saw: sent again, or after another change, nothing happens.
     */
    @Transactional
    public PlanDto postpone(UUID planId, UUID phaseId, int weeks) {
        LocalDate today = today();
        OpenPhase open = openPhase(planId, phaseId, today);
        if (open.dto().weeks() != weeks) {
            return toDto(open.plan(), today);
        }
        long missing = ChronoUnit.DAYS.between(open.dto().endsOn(), today.plusWeeks(1));
        int longer = weeks + (int) Math.max(1, Math.ceilDiv(missing, 7));
        if (longer > MAX_PHASE_WEEKS) {
            throw new InvalidRequestException(
                    "Una fase dura al massimo " + MAX_PHASE_WEEKS + " settimane: non posso rimandare ancora.");
        }
        int total = toDto(open.plan(), today).phases().stream()
                .mapToInt(PlanPhaseDto::weeks)
                .sum();
        if (total - weeks + longer > MAX_TOTAL_WEEKS) {
            throw new InvalidRequestException(
                    "Un piano dura al massimo " + MAX_TOTAL_WEEKS + " settimane: non posso rimandare ancora.");
        }
        open.phase().lengthen(longer);
        return toDto(open.plan(), today);
    }

    private record OpenPhase(TrainingPlan plan, PlanPhase phase, PlanPhaseDto dto) {}

    /** The phase being followed (in progress or due), locked for a change. */
    private OpenPhase openPhase(UUID planId, UUID phaseId, LocalDate today) {
        TrainingPlan plan = plans.findByIdAndUserId(planId, currentUser.id())
                .orElseThrow(() -> new ResourceNotFoundException("No plan " + planId));
        // Locked before anything loads it, or closing it would write back routines read before someone linked one.
        Optional<PlanPhase> locked = phases.findForUpdate(phaseId, planId, currentUser.id());
        PlanPhaseDto open = toDto(plan, today).phases().stream()
                .filter(p -> p.state() != PhaseState.ENDED)
                .findFirst()
                .orElse(null);
        if (plan.status() != PlanStatus.ACTIVE
                || open == null
                || !open.id().equals(phaseId)
                || (open.state() != PhaseState.CURRENT && open.state() != PhaseState.DUE)) {
            throw new InvalidRequestException("Non c'è una fase in corso da chiudere.");
        }
        return new OpenPhase(plan, locked.orElseThrow(), open);
    }

    /** Phases follow each other from the plan start; a phase whose weeks are over stays the followed one (DUE) until the user closes it. */
    private PlanDto toDto(TrainingPlan plan, LocalDate today) {
        List<PlanPhaseDto> list = new ArrayList<>();
        LocalDate start = plan.startsOn();
        boolean openFound = false;
        for (PlanPhase phase : phases.findByPlanIdAndUserIdOrderByPositionAsc(plan.id(), currentUser.id())) {
            if (phase.fromFirstWorkout()) {
                start = firstDay(start, phase.closedOn(), today);
            }
            LocalDate end = phase.closedOn() != null
                    ? phase.closedOn()
                    : start.plusWeeks(phase.weeks()).minusDays(1);
            PhaseState state = PhaseState.ENDED;
            LocalDate next = end.plusDays(1);
            if (phase.closedOn() == null) {
                if (openFound) {
                    state = PhaseState.UPCOMING;
                } else {
                    openFound = true;
                    state = today.isBefore(start)
                            ? PhaseState.UPCOMING
                            : today.isAfter(end) ? PhaseState.DUE : PhaseState.CURRENT;
                    next = state == PhaseState.DUE ? today.plusDays(1) : next;
                }
            }
            list.add(new PlanPhaseDto(
                    phase.id(),
                    phase.position(),
                    phase.kind(),
                    phase.name(),
                    phase.weeks(),
                    phase.notes(),
                    start,
                    end,
                    state,
                    (int) ChronoUnit.DAYS.between(today, end),
                    phase.routineIds()));
            start = next;
        }
        return new PlanDto(
                plan.id(),
                plan.name(),
                plan.goal(),
                plan.daysPerWeek(),
                list.isEmpty() ? plan.startsOn() : list.getFirst().startsOn(),
                start.minusDays(1),
                plan.status(),
                list);
    }

    /**
     * The day of the first workout from {@code start} on; until there is one, an open phase has not begun and slides
     * with today.
     */
    // shortcut: only workouts recorded in Ghisa count, not the history imported from Hevy (Ghisa left it, ADR 0036).
    private LocalDate firstDay(LocalDate start, LocalDate closedOn, LocalDate today) {
        Instant first = workouts.firstStartFrom(
                currentUser.id(), start.atStartOfDay(zone).toInstant());
        LocalDate day = first == null ? null : LocalDate.ofInstant(first, zone);
        if (closedOn != null) {
            return day == null || day.isAfter(closedOn) ? start : day;
        }
        return day != null ? day : start.isAfter(today) ? start : today;
    }

    private static void validate(PlanInputDto input) {
        if (input == null
                || input.name() == null
                || input.name().isBlank()
                || input.name().length() > MAX_NAME) {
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
            if (phase == null
                    || phase.kind() == null
                    || phase.name() == null
                    || phase.name().isBlank()
                    || phase.name().length() > MAX_PHASE_NAME
                    || phase.weeks() == null
                    || phase.weeks() < 1
                    || phase.weeks() > MAX_PHASE_WEEKS
                    || (phase.notes() != null && phase.notes().length() > MAX_NOTES)) {
                throw new InvalidRequestException("phases: each one needs a kind, a name (1-" + MAX_PHASE_NAME
                        + " characters) and 1-" + MAX_PHASE_WEEKS + " weeks");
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
