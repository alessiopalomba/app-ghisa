package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.config.WriteProperties;
import io.github.alessiopalomba.ghisa.exception.HevyApiException;
import io.github.alessiopalomba.ghisa.exception.HevyConflictException;
import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.exception.WriteDisabledException;
import io.github.alessiopalomba.ghisa.model.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.RoutineArchive;
import io.github.alessiopalomba.ghisa.model.dto.HevyResourceDto;
import io.github.alessiopalomba.ghisa.model.dto.PlanPhaseDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineArchiveDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineArchiveItemDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineArchiveResultDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineEditDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineFolderDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineUpdateRequestDto;
import io.github.alessiopalomba.ghisa.service.HevyResourceSyncService;
import io.github.alessiopalomba.ghisa.service.HevyWriteAuditService;
import io.github.alessiopalomba.ghisa.service.PlanService;
import io.github.alessiopalomba.ghisa.service.RoutineArchiveService;
import io.github.alessiopalomba.ghisa.service.StoredDataService;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Archives the routines of a plan phase (ADR 0020). For each routine, in order: a full copy is kept in Ghisa first;
 * then Hevy is asked to move it into the folder "Archivio" (created once if there is none). A routine counts as moved
 * only after Hevy has answered; if a move fails the rest are not tried, the copies stay, and the same button can be
 * pressed again. Same guards as every other write: the write flag, one write at a time, an audit row before the
 * request, and nothing is ever deleted.
 */
@RestController
@RequestMapping("/api")
public class RoutineArchiveController {

    static final String ARCHIVE_FOLDER = "Archivio";
    private static final Logger LOG = LoggerFactory.getLogger(RoutineArchiveController.class);

    private final PlanService plans;
    private final StoredDataService storedData;
    private final HevyStoredDataReader reader;
    private final HevyApiController hevyApi;
    private final HevyResourceSyncService resourceSync;
    private final HevyWriteAuditService audit;
    private final RoutineArchiveService archive;
    private final WriteProperties write;

    public RoutineArchiveController(PlanService plans, StoredDataService storedData, HevyStoredDataReader reader,
            HevyApiController hevyApi, HevyResourceSyncService resourceSync, HevyWriteAuditService audit,
            RoutineArchiveService archive, WriteProperties write) {
        this.plans = plans;
        this.storedData = storedData;
        this.reader = reader;
        this.hevyApi = hevyApi;
        this.resourceSync = resourceSync;
        this.audit = audit;
        this.archive = archive;
        this.write = write;
    }

    /** The archive page: the copies, newest first. */
    @GetMapping("/routine-archive")
    public List<RoutineArchiveDto> list() {
        return archive.list().stream().map(a -> new RoutineArchiveDto(a.id(), a.routineId(), a.title(), a.archivedAt(),
                a.movedOnHevyAt() != null, reader.routineForEdit(a.payload()).exercises())).toList();
    }

    @PostMapping("/plans/{planId}/phases/{phaseId}/archive")
    public RoutineArchiveResultDto archivePhase(@PathVariable UUID planId, @PathVariable UUID phaseId) {
        if (!write.enabled()) {
            throw new WriteDisabledException("Le modifiche a Hevy sono spente: attivale in locale con ghisa.write.enabled.");
        }
        PlanPhaseDto phase = plans.active().filter(p -> p.id().equals(planId)).stream().flatMap(p -> p.phases().stream())
                .filter(ph -> ph.id().equals(phaseId)).findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("No phase " + phaseId + " in the active plan"));
        synchronized (RoutineController.WRITE_LOCK) {
            return archive(phase);
        }
    }

    private RoutineArchiveResultDto archive(PlanPhaseDto phase) {
        List<RoutineArchiveItemDto> items = new ArrayList<>();
        Long folderId = null;
        boolean stopped = false;
        for (String routineId : phase.routineIds()) {
            String json = storedData.resourceJson(HevyResourceKind.ROUTINE, routineId).orElse(null);
            if (json == null) {
                items.add(new RoutineArchiveItemDto(routineId, routineId, false, "Non la trovo tra le schede salvate: se l'hai cancellata su Hevy non c'è niente da archiviare, altrimenti sincronizza e riprova."));
                continue;
            }
            RoutineEditDto edit = reader.routineForEdit(json);
            RoutineArchive copy = archive.keepCopy(routineId, edit.title(), json, phase.id());
            if (stopped) {
                items.add(new RoutineArchiveItemDto(routineId, edit.title(), false, "Copia salvata, non spostata: una scheda precedente non è stata spostata."));
                continue;
            }
            try {
                folderId = folderId == null ? archiveFolder() : folderId;
                moveOnHevy(routineId, folderId, copy);
                items.add(new RoutineArchiveItemDto(routineId, edit.title(), true, null));
            } catch (HevyApiException | HevyConflictException e) {
                stopped = true;
                LOG.warn("Routine not moved to the archive folder: {}", e.getMessage());
                items.add(new RoutineArchiveItemDto(routineId, edit.title(), false, e instanceof HevyConflictException ? e.getMessage()
                        : "Copia salvata, ma Hevy non ha risposto come previsto: riprova tra poco."));
            }
        }
        return new RoutineArchiveResultDto(folderId, items);
    }

    /** The folder "Archivio" as last synced, or a new one on Hevy. */
    private long archiveFolder() {
        return reader.routineFolders(storedData.resourceJson(HevyResourceKind.ROUTINE_FOLDER)).stream()
                .filter(f -> ARCHIVE_FOLDER.equalsIgnoreCase(f.title())).map(RoutineFolderDto::id).findFirst()
                .orElseGet(this::createArchiveFolder);
    }

    private long createArchiveFolder() {
        String body = hevyApi.routineFolderBody(ARCHIVE_FOLDER);
        UUID auditId = audit.begin(HevyResourceKind.ROUTINE_FOLDER, "(new)", "{}", body, null);
        HevyResourceDto folder = hevyApi.createRoutineFolder(body);
        audit.complete(auditId, null);
        resourceSync.storeOne(HevyResourceKind.ROUTINE_FOLDER, folder);
        LOG.info("Archive folder created on Hevy (audit {})", auditId);
        return Long.parseLong(folder.id());
    }

    private void moveOnHevy(String routineId, long folderId, RoutineArchive copy) {
        HevyResourceDto live = hevyApi.fetchRoutine(routineId);
        Long inFolder = reader.routines(List.of(live.rawJson())).stream().findFirst().map(RoutineDetailsDto::folderId).orElse(null);
        if (!Objects.equals(inFolder, folderId)) {
            RoutineEditDto current = reader.routineForEdit(live.rawJson());
            String body = hevyApi.routineUpdateBody(new RoutineUpdateRequestDto(current.title(), live.updatedAt(), current.exercises()), folderId);
            UUID auditId = audit.begin(HevyResourceKind.ROUTINE, routineId, live.rawJson(), body, live.updatedAt());
            HevyResourceDto moved = hevyApi.updateRoutine(routineId, body);
            audit.complete(auditId, moved.updatedAt());
            resourceSync.storeOne(HevyResourceKind.ROUTINE, moved);
            LOG.info("Routine moved to the archive folder on Hevy (audit {})", auditId);
        }
        archive.markMoved(copy.id());
    }
}
