package io.github.alessiopalomba.ghisa.service.plan;

import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.dto.plan.PhaseState;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanDto;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanPhaseDto;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanStartDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionDto;
import io.github.alessiopalomba.ghisa.model.week.SessionKind;
import io.github.alessiopalomba.ghisa.repository.account.UserDataRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import io.github.alessiopalomba.ghisa.service.routines.OwnRoutineService;
import io.github.alessiopalomba.ghisa.service.week.ScheduleService;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Saves routines, plan, phase and calendar together: everything or nothing (ADR 0039). Sending the same confirm again
 * changes nothing: routines and sessions have stable ids, and an active plan is never replaced.
 */
@Service
public class PlanStartService {

    private static final int MAX_ROUTINES = 7;

    private final PlanService plans;
    private final PlanAdvanceService advancer;
    private final OwnRoutineService routines;
    private final ScheduleService schedule;
    private final UserDataRepository userData;
    private final CurrentUser currentUser;

    public PlanStartService(
            PlanService plans,
            PlanAdvanceService advancer,
            OwnRoutineService routines,
            ScheduleService schedule,
            UserDataRepository userData,
            CurrentUser currentUser) {
        this.plans = plans;
        this.advancer = advancer;
        this.routines = routines;
        this.schedule = schedule;
        this.userData = userData;
        this.currentUser = currentUser;
    }

    /**
     * The confirm of a change of phase: {@code closing} is passed (its routines archived) and the new routines go into
     * the phase after it, all or nothing. A phase already closed is left as it is.
     */
    @Transactional
    public PlanDto startAfter(UUID closing, PlanStartDto request, LocalDate today) {
        List<OwnRoutineDto> content = checked(request);
        userData.lockUntilCommit(currentUser.id());
        plans.lockPhases();
        PlanDto plan = plans.active().orElseThrow(() -> new InvalidRequestException("Non c'è un piano attivo."));
        PlanPhaseDto old = plan.phases().stream()
                .filter(p -> p.id().equals(closing))
                .findFirst()
                .orElseThrow(() -> new InvalidRequestException("Quella fase non è del piano che segui."));
        boolean toNext = plan.phases().stream()
                .anyMatch(p -> p.position() == old.position() + 1 && p.id().equals(request.phaseId()));
        if (!toNext) {
            throw new InvalidRequestException("Le nuove schede vanno nella fase che viene dopo.");
        }
        if (old.state() != PhaseState.ENDED) {
            advancer.advance(plan.id(), closing);
        } else if (!saved().containsAll(content.stream().map(OwnRoutineDto::id).toList())) {
            // Not a resend: another confirm already passed this phase.
            throw new InvalidRequestException(
                    "Quella fase è già chiusa: per rifare le schede della nuova apri il Piano.");
        }
        PlanDto started = start(request, today);
        // With the calendar left alone, the days of the archived routines go to the new ones.
        if (request.weekdays() == null || request.weekdays().isEmpty()) {
            // Those a later phase also has stay in use, as in PlanAdvanceService.
            Set<String> gone = new HashSet<>(old.routineIds());
            started.phases().stream()
                    .filter(p -> p.state() != PhaseState.ENDED)
                    .forEach(p -> gone.removeAll(p.routineIds()));
            keepDays(gone, content, today);
        }
        return started;
    }

    @Transactional
    public PlanDto start(PlanStartDto request, LocalDate today) {
        List<OwnRoutineDto> content = checked(request);
        userData.lockUntilCommit(currentUser.id());
        plans.lockPhases();
        PlanDto plan = plans.active().orElseGet(() -> {
            if (request.plan() == null) {
                throw new InvalidRequestException("Non c'è un piano attivo.");
            }
            return plans.create(request.plan());
        });
        PlanPhaseDto phase = plan.phases().stream()
                .filter(p -> p.state() != PhaseState.ENDED
                        && (request.phaseId() == null || p.id().equals(request.phaseId())))
                .findFirst()
                .orElseThrow(() -> new InvalidRequestException("Quella fase non è più da preparare."));
        // One already there was saved by an earlier send of this confirm, and may have been edited since.
        Set<UUID> saved = saved();
        content.stream().filter(r -> !saved.contains(r.id())).forEach(r -> routines.save(r.id(), r));
        plans.replaceRoutines(
                plan.id(),
                phase.id(),
                content.stream().map(r -> r.id().toString()).toList());
        // A phase that had no routines is starting now.
        if (phase.routineIds().isEmpty()) {
            plans.countFromFirstWorkout(plan.id(), phase.id());
        }
        if (request.weekdays() != null && !request.weekdays().isEmpty()) {
            plans.setDaysPerWeek(Math.min(PlanService.MAX_DAYS_PER_WEEK, calendar(request, today)));
        }
        return plans.active().orElseThrow();
    }

    private static List<OwnRoutineDto> checked(PlanStartDto request) {
        List<OwnRoutineDto> content = request.routines();
        if (content == null
                || content.isEmpty()
                || content.size() > MAX_ROUTINES
                || content.stream().anyMatch(r -> r == null || r.id() == null)) {
            throw new InvalidRequestException("Servono da 1 a " + MAX_ROUTINES + " schede.");
        }
        return content;
    }

    private Set<UUID> saved() {
        return routines.all().stream().map(OwnRoutineDto::id).collect(Collectors.toSet());
    }

    /** Same days and times: a session whose routine left with the old phase gets the next of the new ones. */
    private void keepDays(Set<String> gone, List<OwnRoutineDto> content, LocalDate today) {
        List<SessionDto> week = new ArrayList<>(schedule.current());
        int moved = 0;
        for (int i = 0; i < week.size(); i++) {
            SessionDto s = week.get(i);
            if (s.kind() == SessionKind.ROUTINE && gone.contains(s.routineId())) {
                String next = content.get(moved++ % content.size()).id().toString();
                week.set(i, new SessionDto(s.id(), s.weekday(), s.time(), s.kind(), next, null, null, null, s.notes()));
            }
        }
        if (moved > 0) {
            schedule.replace(week, today);
        }
    }

    /** The new routines take the strength days; runs, morning and rest stay as they are. */
    private int calendar(PlanStartDto request, LocalDate today) {
        List<OwnRoutineDto> content = request.routines();
        if (request.time() == null
                || request.weekdays().stream().anyMatch(d -> d == null || d < 1 || d > 7)
                || request.weekdays().stream().distinct().count() < content.size()) {
            throw new InvalidRequestException("Scegli l'orario e almeno " + content.size() + " giorni.");
        }
        List<Integer> days = request.weekdays().stream().distinct().sorted().toList();
        List<SessionDto> week = new ArrayList<>(schedule.current().stream()
                .filter(s -> s.kind() != SessionKind.ROUTINE)
                .toList());
        for (int i = 0; i < days.size(); i++) {
            String routine = content.get(i % content.size()).id().toString();
            UUID id = UUID.nameUUIDFromBytes((routine + "/" + days.get(i)).getBytes(StandardCharsets.UTF_8));
            week.add(new SessionDto(
                    id, days.get(i), request.time(), SessionKind.ROUTINE, routine, null, null, null, null));
        }
        schedule.replace(week, today);
        return days.size();
    }
}
