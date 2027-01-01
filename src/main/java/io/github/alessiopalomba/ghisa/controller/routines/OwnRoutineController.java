package io.github.alessiopalomba.ghisa.controller.routines;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.controller.exercises.KnownExercises;
import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.dto.plan.PhaseState;
import io.github.alessiopalomba.ghisa.model.dto.routines.ArchivedRoutineDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineImportDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.PendingImportDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineArchiveResultDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineFolderNameDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionDto;
import io.github.alessiopalomba.ghisa.service.plan.PlanService;
import io.github.alessiopalomba.ghisa.service.routines.OwnRoutineService;
import io.github.alessiopalomba.ghisa.service.week.ScheduleService;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Collections;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.ObjectReader;
import tools.jackson.databind.json.JsonMapper;

/** Routines made in Ghisa (ADR 0029). The import reads the stored Hevy routines; nothing calls Hevy. */
@RestController
@RequestMapping("/api/own-routines")
public class OwnRoutineController {

    /** Unlike the application's mapper, refuses 5.5 repetitions instead of cutting them to 5. */
    private static final ObjectReader BODY = JsonMapper.builder()
            .disable(DeserializationFeature.ACCEPT_FLOAT_AS_INT)
            .build()
            .readerFor(OwnRoutineDto.class);

    private final OwnRoutineService ownRoutines;
    private final KnownExercises known;
    private final HevyRoutineCandidates candidates;

    private final PlanService plans;
    private final ScheduleService schedule;
    private final Clock clock;
    private final ZoneId zone;

    public OwnRoutineController(
            OwnRoutineService ownRoutines,
            HevyRoutineCandidates candidates,
            PlanService plans,
            ScheduleService schedule,
            Clock clock,
            GhisaProperties properties,
            KnownExercises known) {
        this.known = known;
        this.plans = plans;
        this.schedule = schedule;
        this.clock = clock;
        this.zone = properties.zone();
        this.ownRoutines = ownRoutines;
        this.candidates = candidates;
    }

    @GetMapping
    public List<OwnRoutineDto> list() {
        return ownRoutines.list();
    }

    @PutMapping(path = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public OwnRoutineDto save(@PathVariable UUID id, @RequestBody byte[] body) {
        OwnRoutineDto routine = read(body);
        known.requireOf(Collections.singletonList(routine));
        return ownRoutines.save(id, routine);
    }

    private static OwnRoutineDto read(byte[] body) {
        try {
            OwnRoutineDto routine = BODY.readValue(body);
            if (routine != null) {
                return routine;
            }
        } catch (JacksonException e) {
            // Jackson's message may quote what the user sent: it goes neither to the answer nor to the log.
        }
        throw new InvalidRequestException("Il contenuto non è una scheda: controlla i campi e i loro tipi");
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        ownRoutines.delete(id, LocalDate.now(clock.withZone(zone)));
    }

    @GetMapping("/archived")
    public List<ArchivedRoutineDto> archived() {
        return ownRoutines.archived();
    }

    /** The body is ignored but must be JSON ({@code {}}), like every write. */
    @PostMapping(path = "/{id}/archive", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void archive(@PathVariable UUID id) {
        ownRoutines.archive(id);
    }

    @PostMapping(path = "/{id}/restore", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void restore(@PathVariable UUID id) {
        ownRoutines.restore(id);
    }

    @PostMapping(path = "/folder-archive", consumes = MediaType.APPLICATION_JSON_VALUE)
    public RoutineArchiveResultDto archiveFolder(@RequestBody RoutineFolderNameDto request) {
        return new RoutineArchiveResultDto(ownRoutines.archiveFolder(request.folder()));
    }

    /** The stored Hevy routines with no copy yet. */
    @GetMapping("/pending")
    public PendingImportDto pending() {
        List<RoutineDetailsDto> pending = candidates.pending();
        Set<String> used = Stream.concat(
                        plans.active().stream()
                                .flatMap(p -> p.phases().stream())
                                .filter(p -> p.state() != PhaseState.ENDED)
                                .flatMap(p -> p.routineIds().stream()),
                        schedule.current().stream().map(SessionDto::routineId))
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        return new PendingImportDto(
                pending.size(),
                pending,
                pending.stream()
                        .map(RoutineDetailsDto::id)
                        .filter(used::contains)
                        .toList());
    }

    /** The body is ignored but must be JSON ({@code {}}), like every write. */
    @PostMapping(path = "/import", consumes = MediaType.APPLICATION_JSON_VALUE)
    public OwnRoutineImportDto importFromHevy() {
        HevyRoutineCandidates.Found found = candidates.find();
        OwnRoutineImportDto result = ownRoutines.importFromHevy(found.routines(), found.folders());
        return new OwnRoutineImportDto(result.imported(), result.skipped() + found.unreadable(), result.cut());
    }
}
