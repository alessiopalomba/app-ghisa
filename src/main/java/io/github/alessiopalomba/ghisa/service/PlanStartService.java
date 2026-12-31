package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.SessionKind;
import io.github.alessiopalomba.ghisa.model.dto.OwnRoutineDto;
import io.github.alessiopalomba.ghisa.model.dto.PhaseState;
import io.github.alessiopalomba.ghisa.model.dto.PlanDto;
import io.github.alessiopalomba.ghisa.model.dto.PlanPhaseDto;
import io.github.alessiopalomba.ghisa.model.dto.PlanStartDto;
import io.github.alessiopalomba.ghisa.model.dto.SessionDto;
import io.github.alessiopalomba.ghisa.repository.UserDataRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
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
    private final OwnRoutineService routines;
    private final ScheduleService schedule;
    private final UserDataRepository userData;
    private final CurrentUser currentUser;

    public PlanStartService(
            PlanService plans,
            OwnRoutineService routines,
            ScheduleService schedule,
            UserDataRepository userData,
            CurrentUser currentUser) {
        this.plans = plans;
        this.routines = routines;
        this.schedule = schedule;
        this.userData = userData;
        this.currentUser = currentUser;
    }

    @Transactional
    public PlanDto start(PlanStartDto request, LocalDate today) {
        List<OwnRoutineDto> content = request.routines();
        if (content == null
                || content.isEmpty()
                || content.size() > MAX_ROUTINES
                || content.stream().anyMatch(r -> r == null || r.id() == null)) {
            throw new InvalidRequestException("Servono da 1 a " + MAX_ROUTINES + " schede.");
        }
        userData.lockUntilCommit(currentUser.id());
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
        Set<UUID> saved = routines.all().stream().map(OwnRoutineDto::id).collect(Collectors.toSet());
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
