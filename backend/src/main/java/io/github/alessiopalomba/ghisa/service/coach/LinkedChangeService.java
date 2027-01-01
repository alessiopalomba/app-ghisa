package io.github.alessiopalomba.ghisa.service.coach;

import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.coach.LinkedAction;
import io.github.alessiopalomba.ghisa.model.dto.coach.LinkedApplyDto;
import io.github.alessiopalomba.ghisa.model.dto.coach.LinkedChangeDto;
import io.github.alessiopalomba.ghisa.model.dto.coach.LinkedRequestDto;
import io.github.alessiopalomba.ghisa.model.dto.coach.LinkedResultDto;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionGoalDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.AthleteProfileDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.BodyMeasurementDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionDto;
import io.github.alessiopalomba.ghisa.service.history.WorkoutValidator;
import io.github.alessiopalomba.ghisa.service.nutrition.NutritionGoalService;
import io.github.alessiopalomba.ghisa.service.nutrition.NutritionValidator;
import io.github.alessiopalomba.ghisa.service.plan.PlanService;
import io.github.alessiopalomba.ghisa.service.profile.DayTimeService;
import io.github.alessiopalomba.ghisa.service.profile.InjuryService;
import io.github.alessiopalomba.ghisa.service.profile.ProfileService;
import io.github.alessiopalomba.ghisa.service.week.ScheduleService;
import io.github.alessiopalomba.ghisa.service.week.ScheduleValidator;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.Year;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.function.UnaryOperator;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Proposes what follows from a save, and writes one proposal when the user says so (ADR 0035). */
@Service
public class LinkedChangeService {

    /** What only the HTTP side can read: the stored Hevy data put together with the user's own routines. */
    public record Stored(
            List<BodyMeasurementDto> measurements,
            List<RoutineDetailsDto> routines,
            List<ExerciseTemplateDto> templates) {}

    private final ProfileService profiles;
    private final NutritionGoalService goals;
    private final ScheduleService schedule;
    private final DayTimeService dayTimes;
    private final InjuryService injuries;
    private final PlanService plans;
    private final Clock clock;

    public LinkedChangeService(
            ProfileService profiles,
            NutritionGoalService goals,
            ScheduleService schedule,
            DayTimeService dayTimes,
            InjuryService injuries,
            PlanService plans,
            Clock clock) {
        this.profiles = profiles;
        this.goals = goals;
        this.schedule = schedule;
        this.dayTimes = dayTimes;
        this.injuries = injuries;
        this.plans = plans;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<LinkedChangeDto> follow(LinkedRequestDto change, Stored stored) {
        check(change);
        return LinkedRules.of(change, state(change, stored));
    }

    /**
     * Writes one item, worked out again from the stored data: if it no longer reads as the user saw it, nothing is
     * written. {@code today} is the user's day, for the weekly program.
     */
    @Transactional
    public LinkedResultDto apply(LinkedApplyDto request, Stored stored, LocalDate today) {
        LinkedRequestDto change = request.change();
        LinkedChangeDto item = follow(change, stored).stream()
                .filter(i -> i.action() == LinkedAction.APPLY
                        && i.id().equals(request.id())
                        && Objects.equals(i.from(), request.from())
                        && Objects.equals(i.to(), request.to()))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("La proposta non vale più: i dati sono cambiati"));
        LinkedRequestDto followUp = write(item, today);
        return new LinkedResultDto(follow(change, stored), followUp);
    }

    private LinkedRequestDto write(LinkedChangeDto item, LocalDate today) {
        String id = item.id();
        if (id.equals(LinkedRules.PLAN_DAYS)) {
            plans.setDaysPerWeek(Integer.parseInt(item.to().split(" ")[0]));
        } else if (id.equals(LinkedRules.PROFILE_DAYS)) {
            AthleteProfileDto p = profiles.get();
            profiles.save(new AthleteProfileDto(
                    p.goal(),
                    p.birthYear(),
                    p.sex(),
                    p.heightCm(),
                    p.trainingYears(),
                    Integer.valueOf(item.to()),
                    p.minutesPerSession(),
                    p.equipment(),
                    p.healthNotes(),
                    p.preferences(),
                    p.trainingWeekdays(),
                    p.trainingTime(),
                    p.allergies(),
                    p.kitchen(),
                    p.budget(),
                    p.foodTastes()));
        } else if (id.equals(LinkedRules.ACTIVITY)) {
            goals.save(LinkedRules.withActivity(goals.saved(), LinkedRules.activity(item.to())));
        } else if (id.startsWith(LinkedRules.MANUAL)) {
            NutritionGoalDto goal = goals.saved();
            goals.save(LinkedRules.withoutManual(goal, id.substring(LinkedRules.MANUAL.length())));
        } else if (id.startsWith(LinkedRules.MORNING)) {
            UUID session = LinkedRules.session(id);
            LocalTime at = LocalTime.parse(item.to());
            program(s -> s.id().equals(session) ? at(s, at) : s, today);
        }
        return null;
    }

    private void program(UnaryOperator<SessionDto> change, LocalDate today) {
        schedule.replace(
                schedule.current().stream().map(change).filter(Objects::nonNull).toList(), today);
    }

    private static SessionDto at(SessionDto s, LocalTime time) {
        return new SessionDto(
                s.id(),
                s.weekday(),
                time,
                s.kind(),
                s.routineId(),
                s.runKind(),
                s.durationSeconds(),
                s.distanceMeters(),
                s.notes());
    }

    /** What the client sends as "before" is checked like any input. */
    private static void check(LinkedRequestDto change) {
        if (change.kind() == null) {
            throw new InvalidRequestException("kind: manca");
        }
        if (change.goal() != null) {
            NutritionValidator.validate(change.goal());
        }
        if (change.injuryMuscles() != null) {
            WorkoutValidator.require(
                    change.injuryMuscles().stream().allMatch(Objects::nonNull), "injuryMuscles: valori mancanti");
        }
        if (change.sessions() != null) {
            ScheduleValidator.sessions(change.sessions());
        }
    }

    private LinkedRules.State state(LinkedRequestDto change, Stored stored) {
        InjuryDto injury = change.injuryId() == null ? null : injury(change.injuryId());
        return new LinkedRules.State(
                profiles.get(),
                goals.saved(),
                NutritionGoalService.latestWeight(stored.measurements()),
                schedule.current(),
                dayTimes.get(),
                injury,
                plans.active().orElse(null),
                stored.routines(),
                stored.templates(),
                Year.now(clock).getValue());
    }

    private InjuryDto injury(String id) {
        try {
            return injuries.get(UUID.fromString(id));
        } catch (IllegalArgumentException e) {
            throw new InvalidRequestException("injuryId non valido");
        }
    }
}
