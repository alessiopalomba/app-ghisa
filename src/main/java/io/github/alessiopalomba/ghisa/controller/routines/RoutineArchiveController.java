package io.github.alessiopalomba.ghisa.controller.routines;

import io.github.alessiopalomba.ghisa.controller.HevyStoredDataReader;
import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.exception.RoutineConflictException;
import io.github.alessiopalomba.ghisa.model.dto.plan.PhaseState;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanDto;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanPhaseDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineArchiveDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineArchiveResultDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineFolderDto;
import io.github.alessiopalomba.ghisa.model.hevy.HevyResourceKind;
import io.github.alessiopalomba.ghisa.service.hevy.StoredDataService;
import io.github.alessiopalomba.ghisa.service.plan.PlanAdvanceService;
import io.github.alessiopalomba.ghisa.service.plan.PlanService;
import io.github.alessiopalomba.ghisa.service.routines.OwnRoutineService;
import io.github.alessiopalomba.ghisa.service.routines.RoutineArchiveService;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * The archive (ADR 0036): archiving only marks routines of Ghisa, nothing is sent to Hevy. The copies of Hevy
 * routines made before stay readable.
 */
@RestController
@RequestMapping("/api")
public class RoutineArchiveController {

    static final String ARCHIVE_FOLDER = "Archivio";

    private final PlanService plans;
    private final PlanAdvanceService advances;
    private final OwnRoutineService ownRoutines;
    private final StoredDataService storedData;
    private final HevyStoredDataReader reader;
    private final RoutineArchiveService archive;
    private final HevyRoutineCandidates candidates;

    public RoutineArchiveController(
            PlanService plans,
            PlanAdvanceService advances,
            OwnRoutineService ownRoutines,
            StoredDataService storedData,
            HevyStoredDataReader reader,
            RoutineArchiveService archive,
            HevyRoutineCandidates candidates) {
        this.candidates = candidates;
        this.plans = plans;
        this.advances = advances;
        this.ownRoutines = ownRoutines;
        this.storedData = storedData;
        this.reader = reader;
        this.archive = archive;
    }

    /** The archive page: the copies, newest first. */
    @GetMapping("/routine-archive")
    public List<RoutineArchiveDto> list() {
        return archive.list().stream()
                .map(a -> new RoutineArchiveDto(
                        a.id(),
                        a.routineId(),
                        a.title(),
                        a.folderTitle(),
                        a.archivedAt(),
                        a.movedOnHevyAt() != null,
                        a.hiddenAt() != null,
                        reader.routineForEdit(a.payload()).exercises()))
                .toList();
    }

    /** Deletes an archive copy for good. Hevy is not touched. */
    @DeleteMapping("/routine-archive/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCopy(@PathVariable UUID id) {
        archive.delete(id);
    }

    /** Hides a routine from Ghisa: a copy is kept and Hevy is not touched (the routine stays where it is on Hevy). */
    @PostMapping("/routines/{routineId}/hide")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void hide(@PathVariable String routineId) {
        String json = storedData
                .resourceJson(HevyResourceKind.ROUTINE, routineId)
                .orElseThrow(() -> new ResourceNotFoundException("No routine " + routineId));
        archive.hide(routineId, reader.routineForEdit(json).title(), json, folderTitleOf(json));
    }

    /** Archives the routines of a phase of the active plan. */
    @PostMapping("/plans/{planId}/phases/{phaseId}/archive")
    public RoutineArchiveResultDto archivePhase(@PathVariable UUID planId, @PathVariable UUID phaseId) {
        PlanPhaseDto phase = plans.active().filter(p -> p.id().equals(planId)).stream()
                .flatMap(p -> p.phases().stream())
                .filter(ph -> ph.id().equals(phaseId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("No phase " + phaseId + " in the active plan"));
        requireImported(phase);
        return new RoutineArchiveResultDto(ownRoutines.archive(phase.routineIds()));
    }

    /** Passing on from the phase being followed (ADR 0023): it is closed and its routines are archived. */
    @PostMapping("/plans/{planId}/advance")
    public RoutineArchiveResultDto advance(@PathVariable UUID planId) {
        PlanDto plan = plans.active()
                .filter(p -> p.id().equals(planId))
                .orElseThrow(() -> new ResourceNotFoundException("No active plan " + planId));
        PlanPhaseDto open = plan.phases().stream()
                .filter(p -> p.state() == PhaseState.CURRENT || p.state() == PhaseState.DUE)
                .findFirst()
                .orElseThrow(() -> new InvalidRequestException("Non c'è una fase in corso da chiudere."));
        requireImported(open);
        return new RoutineArchiveResultDto(advances.advance(planId, open.id()));
    }

    /** A routine still only on Hevy cannot be archived: closing or archiving its phase would leave it behind. */
    private void requireImported(PlanPhaseDto phase) {
        if (candidates.pending().stream().anyMatch(r -> phase.routineIds().contains(r.id()))) {
            throw new RoutineConflictException(
                    "Questa fase usa schede che stanno solo su Hevy: prima «Porta le schede in Ghisa».");
        }
    }

    /** The title of the Hevy folder the routine is in now, as last synced (null if it is in none). */
    private String folderTitleOf(String routineJson) {
        Long id = reader.routines(List.of(routineJson)).stream()
                .findFirst()
                .map(RoutineDetailsDto::folderId)
                .orElse(null);
        return id == null
                ? null
                : reader.routineFolders(storedData.resourceJson(HevyResourceKind.ROUTINE_FOLDER)).stream()
                        .filter(f -> f.id() == id)
                        .map(RoutineFolderDto::title)
                        .findFirst()
                        .orElse(null);
    }
}
