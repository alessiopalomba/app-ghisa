package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.dto.AgendaDto;
import io.github.alessiopalomba.ghisa.model.dto.AgendaItemDto;
import io.github.alessiopalomba.ghisa.model.dto.OwnRoutineDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.RunDto;
import io.github.alessiopalomba.ghisa.model.dto.SessionVersionDto;
import io.github.alessiopalomba.ghisa.model.dto.WeekDto;
import io.github.alessiopalomba.ghisa.model.dto.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.service.Agenda;
import io.github.alessiopalomba.ghisa.service.MorningService;
import io.github.alessiopalomba.ghisa.service.OwnRoutineService;
import io.github.alessiopalomba.ghisa.service.RunService;
import io.github.alessiopalomba.ghisa.service.ScheduleService;
import io.github.alessiopalomba.ghisa.service.StoredDataService;
import java.time.Clock;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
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
    private final OwnRoutineService ownRoutines;
    private final StoredDataService storedData;
    private final HevyStoredDataReader reader;
    private final Clock clock;
    private final ZoneId zone;

    public WeekData(
            ScheduleService schedule,
            MorningService morning,
            RunService runs,
            AllWorkouts allWorkouts,
            OwnRoutineService ownRoutines,
            StoredDataService storedData,
            HevyStoredDataReader reader,
            Clock clock,
            GhisaProperties properties) {
        this.schedule = schedule;
        this.morning = morning;
        this.runs = runs;
        this.allWorkouts = allWorkouts;
        this.ownRoutines = ownRoutines;
        this.storedData = storedData;
        this.reader = reader;
        this.clock = clock;
        this.zone = properties.zone();
    }

    /** The user's time zone as their device names it; without one, the configured one. */
    ZoneId zone(String name) {
        if (name == null) {
            return zone;
        }
        try {
            return ZoneId.of(name);
        } catch (DateTimeException e) {
            throw new InvalidRequestException("Fuso orario sconosciuto");
        }
    }

    LocalDate today(ZoneId at) {
        return LocalDate.now(clock.withZone(at));
    }

    AgendaDto agenda(ZoneId at) {
        LocalDate today = today(at);
        List<OwnRoutineDto> own = ownRoutines.list();
        List<RoutineDetailsDto> hevy = reader.routines(storedData.resourceJson(HevyResourceKind.ROUTINE));
        // An imported copy and its Hevy original are one routine; the own copy is the one that is started.
        Map<String, String> copies = own.stream()
                .filter(r -> r.sourceHevyId() != null)
                .collect(Collectors.toMap(OwnRoutineDto::sourceHevyId, r -> r.id().toString()));
        Map<String, String> titles = new HashMap<>();
        hevy.stream().filter(r -> r.title() != null).forEach(r -> titles.put(r.id(), r.title()));
        own.forEach(r -> titles.put(r.id().toString(), r.title()));

        Map<LocalDate, List<String>> workouts = allWorkouts.list().stream()
                .filter(w -> w.routineId() != null)
                .sorted(Comparator.comparing(WorkoutDetailsDto::startTime))
                .collect(Collectors.groupingBy(
                        w -> LocalDate.ofInstant(w.startTime(), at),
                        Collectors.mapping(WorkoutDetailsDto::routineId, Collectors.toList())));
        Map<LocalDate, Integer> ran = runs.all().stream().collect(Collectors.toMap(RunDto::date, r -> 1, Integer::sum));
        Agenda.Done done = new Agenda.Done(workouts, ran, Set.copyOf(morning.days()), schedule.choices());
        List<SessionVersionDto> versions = schedule.versions();
        Set<String> existing = Stream.concat(
                        hevy.stream().map(RoutineDetailsDto::id), own.stream().map(r -> r.id().toString()))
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
                        i.recover()))
                .toList();
        return new AgendaDto(today, items);
    }

    WeekDto forCoach() {
        return new WeekDto(schedule.current(), morning.routine(), runs.all(), agenda(zone));
    }
}
