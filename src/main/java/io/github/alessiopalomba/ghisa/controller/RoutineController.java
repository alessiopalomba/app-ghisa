package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.config.WriteProperties;
import io.github.alessiopalomba.ghisa.exception.HevyConflictException;
import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.exception.WriteDisabledException;
import io.github.alessiopalomba.ghisa.model.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.dto.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.HevyResourceDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineEditDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineUpdateRequestDto;
import io.github.alessiopalomba.ghisa.service.HevyResourceSyncService;
import io.github.alessiopalomba.ghisa.service.HevyWriteAuditService;
import io.github.alessiopalomba.ghisa.service.RoutineRequestValidator;
import io.github.alessiopalomba.ghisa.service.StoredDataService;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Edit view of the stored routines and the one way to change them on Hevy (ADR 0015, 0018). Hevy stays the
 * source: an update is sent to Hevy, then the answer is stored. Writes only accept JSON, like the other writes.
 * <p>
 * An update, in order: the write flag is on; the new version is valid; Hevy still has the version the user read
 * (same update time); the previous version and the body are logged; the body is sent; Hevy's answer is stored.
 */
@RestController
@RequestMapping("/api")
public class RoutineController {

    private static final Logger LOG = LoggerFactory.getLogger(RoutineController.class);
    /** Hevy's ids are UUIDs; anything else is refused before it can become part of a URL we call. */
    private static final String WRITE_OFF = "Le modifiche a Hevy sono spente: attivale in locale con ghisa.write.enabled.";
    private static final String NEW_ROUTINE = "(new)";
    private static final Duration DUPLICATE_WINDOW = Duration.ofMinutes(2);
    private static final String ID = "{id:[A-Za-z0-9_-]{1,64}}";

    private final HevyApiController hevyApi;
    private final HevyStoredDataReader reader;
    private final StoredDataService storedData;
    private final HevyResourceSyncService resourceSync;
    private final HevyWriteAuditService audit;
    private final WriteProperties write;
    private final Object writeLock = new Object();
    private final Clock clock;
    private String lastCreatedBody;
    private Instant lastCreatedAt;

    public RoutineController(HevyApiController hevyApi, HevyStoredDataReader reader, StoredDataService storedData,
            HevyResourceSyncService resourceSync, HevyWriteAuditService audit, WriteProperties write, Clock clock) {
        this.clock = clock;
        this.hevyApi = hevyApi;
        this.reader = reader;
        this.storedData = storedData;
        this.resourceSync = resourceSync;
        this.audit = audit;
        this.write = write;
    }

    @GetMapping("/routines/" + ID)
    public RoutineEditDto get(@PathVariable("id") String id) {
        return storedData.resourceJson(HevyResourceKind.ROUTINE, id).map(reader::routineForEdit)
                .orElseThrow(() -> new ResourceNotFoundException("No routine " + id));
    }

    /** Every exercise a routine can use: the picker of the editor. */
    @GetMapping("/exercise-templates")
    public List<ExerciseTemplateDto> templates() {
        return reader.exerciseTemplates(storedData.resourceJson(HevyResourceKind.EXERCISE_TEMPLATE));
    }

    @PutMapping(path = "/routines/" + ID, consumes = MediaType.APPLICATION_JSON_VALUE)
    public RoutineEditDto update(@PathVariable("id") String id, @RequestBody RoutineUpdateRequestDto request) {
        if (!write.enabled()) {
            throw new WriteDisabledException(WRITE_OFF);
        }
        RoutineRequestValidator.check(request, knownTemplateIds());
        // One update at a time: a double click must not pass the check twice. The second one then finds Hevy's new
        // update time and stops with a conflict.
        synchronized (writeLock) {
            return replaceOnHevy(id, request);
        }
    }

    /** Creates a new routine on Hevy; see ADR 0019 for what guards it. */
    @PostMapping(path = "/routines", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public RoutineEditDto create(@RequestBody RoutineUpdateRequestDto request) {
        if (!write.enabled()) {
            throw new WriteDisabledException(WRITE_OFF);
        }
        RoutineRequestValidator.checkNew(request, knownTemplateIds());
        synchronized (writeLock) {
            return createOnHevy(request);
        }
    }

    private RoutineEditDto createOnHevy(RoutineUpdateRequestDto request) {
        String body = hevyApi.routineUpdateBody(request);
        Instant now = clock.instant();
        if (body.equals(lastCreatedBody) && Duration.between(lastCreatedAt, now).compareTo(DUPLICATE_WINDOW) < 0) {
            throw new HevyConflictException("Hai già creato questa scheda poco fa: guardala nell'elenco delle schede.");
        }
        UUID auditId = audit.begin(HevyResourceKind.ROUTINE, NEW_ROUTINE, "{}", body, null);
        HevyResourceDto created = hevyApi.createRoutine(body);
        audit.complete(auditId, created.updatedAt());
        lastCreatedBody = body;
        lastCreatedAt = now;
        resourceSync.storeOne(HevyResourceKind.ROUTINE, created);
        LOG.info("Routine created on Hevy (audit {})", auditId);
        return reader.routineForEdit(created.rawJson());
    }

    private RoutineEditDto replaceOnHevy(String id, RoutineUpdateRequestDto request) {
        HevyResourceDto live = hevyApi.fetchRoutine(id);
        if (!live.updatedAt().equals(request.expectedUpdatedAt())) {
            resourceSync.storeOne(HevyResourceKind.ROUTINE, live);
            throw new HevyConflictException("La scheda è stata modificata su Hevy mentre la modificavi: ho caricato la "
                    + "versione di Hevy, rifai le tue modifiche su quella.");
        }
        String body = hevyApi.routineUpdateBody(request);
        UUID auditId = audit.begin(HevyResourceKind.ROUTINE, id, live.rawJson(), body, live.updatedAt());
        HevyResourceDto updated = hevyApi.updateRoutine(id, body);
        audit.complete(auditId, updated.updatedAt());
        resourceSync.storeOne(HevyResourceKind.ROUTINE, updated);
        LOG.info("Routine updated on Hevy (audit {})", auditId);
        return reader.routineForEdit(updated.rawJson());
    }

    private Set<String> knownTemplateIds() {
        return templates().stream().map(ExerciseTemplateDto::id).collect(Collectors.toSet());
    }
}
