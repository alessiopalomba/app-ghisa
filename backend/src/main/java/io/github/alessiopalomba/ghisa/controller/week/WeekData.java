package io.github.alessiopalomba.ghisa.controller.week;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.controller.history.AllWorkouts;
import io.github.alessiopalomba.ghisa.controller.routines.HevyRoutineCandidates;
import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.week.AgendaDto;
import io.github.alessiopalomba.ghisa.model.dto.week.AgendaItemDto;
import io.github.alessiopalomba.ghisa.model.dto.week.RunDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionVersionDto;
import io.github.alessiopalomba.ghisa.model.dto.week.WeekDto;
import io.github.alessiopalomba.ghisa.service.profile.HealthDayService;
import io.github.alessiopalomba.ghisa.service.routines.OwnRoutineService;
import io.github.alessiopalomba.ghisa.service.today.DailyCheckService;
import io.github.alessiopalomba.ghisa.service.week.Agenda;
import io.github.alessiopalomba.ghisa.service.week.MorningService;
import io.github.alessiopalomba.ghisa.service.week.RunService;
import io.github.alessiopalomba.ghisa.service.week.ScheduleService;
import java.time.Clock;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.stereotype.Component;

/** Puts together what the agenda of the weekly program is worked out from (ADR 0033), for the page and the coach. */
@Component
public class WeekData {

    /** Enough for the calendar to show two months back and six weeks ahead. */
    private static final int DAYS_BACK = 62;

    private static final int DAYS_AHEAD = 42;

    private final ScheduleService schedule;
    private final MorningService morning;
    private final RunService runs;
    private final AllWorkouts allWorkouts;
    private final DailyCheckService checks;
    private final HealthDayService health;
    private final OwnRoutineService ownRoutines;
    private final HevyRoutineCandidates candidates;
    private final Clock clock;
    private final ZoneId zone;

    public WeekData(
            ScheduleService schedule,
            MorningService morning,
            RunService runs,
            AllWorkouts allWorkouts,
            OwnRoutineService ownRoutines,
            HevyRoutineCandidates candidates,
            Clock clock,
            DailyCheckService checks,
            HealthDayService health,
            GhisaProperties properties) {
        this.schedule = schedule;
        this.morning = morning;
        this.runs = runs;
        this.allWorkouts = allWorkouts;
        this.checks = checks;
        this.health = health;
        this.ownRoutines = ownRoutines;
        this.candidates = candidates;
        this.clock = clock;
        this.zone = properties.zone();
    }

    /** The user's time zone as their device names it; without one, the configured one. */
    public ZoneId zone(String name) {
        if (name == null) {
            return zone;
        }
        try {
            return ZoneId.of(name);
        } catch (DateTimeException e) {
            throw new InvalidRequestException("Fuso orario sconosciuto");
        }
    }

    public LocalDate today(ZoneId at) {
        return LocalDate.now(clock.withZone(at));
    }

    AgendaDto agenda(ZoneId at) {
        LocalDate today = today(at);
        List<OwnRoutineDto> own = ownRoutines.all();
        // A reference to a Hevy routine that has a copy means the copy.
        Map<String, String> copies = own.stream()
                .filter(r -> r.sourceHevyId() != null)
                .collect(Collectors.toMap(OwnRoutineDto::sourceHevyId, r -> r.id().toString()));
        Map<String, String> titles =
                own.stream().collect(Collectors.toMap(r -> r.id().toString(), OwnRoutineDto::title));
        // Until they are imported, the Hevy routines of the program stay what they were.
        List<RoutineDetailsDto> pending = candidates.pending();
        pending.stream().filter(r -> r.title() != null).forEach(r -> titles.put(r.id(), r.title()));
        Map<LocalDate, List<String>> workouts = allWorkouts.list().stream()
                .filter(w -> w.routineId() != null)
                .sorted(Comparator.comparing(WorkoutDetailsDto::startTime))
                .collect(Collectors.groupingBy(
                        w -> LocalDate.ofInstant(w.startTime(), at),
                        Collectors.mapping(WorkoutDetailsDto::routineId, Collectors.toList())));
        Map<LocalDate, Integer> ran = runs.all().stream().collect(Collectors.toMap(RunDto::date, r -> 1, Integer::sum));
        Agenda.Done done = new Agenda.Done(workouts, ran, Set.copyOf(morning.days()), schedule.choices());
        List<SessionVersionDto> versions = schedule.versions();
        // Archived and deleted routines are out of the rotation.
        Set<String> existing = Stream.concat(
                        ownRoutines.list().stream().map(r -> r.id().toString()),
                        pending.stream().map(RoutineDetailsDto::id))
                .collect(Collectors.toSet());
        Set<String> gone = versions.stream()
                .map(v -> v.session().routineId())
                .filter(Objects::nonNull)
                .map(id -> copies.getOrDefault(id, id))
                .filter(id -> !existing.contains(id))
                .collect(Collectors.toSet());
        List<AgendaItemDto> items = Agenda.of(
                        versions, done, today, today.minusDays(DAYS_BACK), today.plusDays(DAYS_AHEAD), copies, gone)
                .stream()
                .map(i -> new AgendaItemDto(
                        i.date(),
                        i.session(),
                        i.session().routineId() == null
                                ? null
                                : titles.get(i.session().routineId()),
                        i.status(),
                        i.movedTo(),
                        i.recovery(),
                        i.recoverOn(),
                        i.recover(),
                        i.movedFrom()))
                .toList();
        return new AgendaDto(today, items);
    }

    /** The routine the session planned on {@code date} has now, wherever it is; {@code null} if it has none. */
    String routineOf(LocalDate date, UUID sessionId, ZoneId at) {
        return agenda(at).items().stream()
                .filter(i -> !i.recovery()
                        && i.session().id().equals(sessionId)
                        && date.equals(i.movedFrom() == null ? i.date() : i.movedFrom()))
                .map(i -> i.session().routineId())
                .filter(Objects::nonNull)
                .findFirst()
                .orElse(null);
    }

    public WeekDto forCoach(ZoneId at) {
        return new WeekDto(
                schedule.current(),
                morning.routine(),
                runs.all(),
                agenda(at),
                checks.recent(),
                health.summary(today(at)));
    }
}
