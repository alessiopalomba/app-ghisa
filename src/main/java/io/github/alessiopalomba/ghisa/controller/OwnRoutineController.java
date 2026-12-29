package io.github.alessiopalomba.ghisa.controller;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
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
import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.RoutineArchive;
import io.github.alessiopalomba.ghisa.model.dto.OwnRoutineDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineEditDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineFolderDto;
import io.github.alessiopalomba.ghisa.service.OwnRoutineService;
import io.github.alessiopalomba.ghisa.service.RoutineArchiveService;
import io.github.alessiopalomba.ghisa.service.StoredDataService;

/** Routines made in Ghisa (ADR 0029). The import reads the stored Hevy routines; nothing calls Hevy. */
@RestController
@RequestMapping("/api/own-routines")
public class OwnRoutineController {

    /** Unlike the application's mapper, refuses 5.5 repetitions instead of cutting them to 5. */
    private static final ObjectReader BODY = JsonMapper.builder()
            .disable(DeserializationFeature.ACCEPT_FLOAT_AS_INT).build().readerFor(OwnRoutineDto.class);

    private final OwnRoutineService ownRoutines;
    private final StoredDataService storedData;
    private final HevyStoredDataReader reader;
    private final RoutineArchiveService archive;

    public OwnRoutineController(OwnRoutineService ownRoutines, StoredDataService storedData, HevyStoredDataReader reader,
            RoutineArchiveService archive) {
        this.ownRoutines = ownRoutines;
        this.storedData = storedData;
        this.reader = reader;
        this.archive = archive;
    }

    @GetMapping
    public List<OwnRoutineDto> list() {
        return ownRoutines.list();
    }

    @PutMapping(path = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public OwnRoutineDto save(@PathVariable UUID id, @RequestBody byte[] body) {
        return ownRoutines.save(id, read(body));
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
        throw new InvalidRequestException("The body is not a routine: check the fields and their types");
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        ownRoutines.delete(id);
    }

    /** The body is ignored but must be JSON ({@code {}}), like every write. */
    @PostMapping(path = "/import", consumes = MediaType.APPLICATION_JSON_VALUE)
    public Map<String, Integer> importFromHevy() {
        Set<String> gone = archive.list().stream().filter(a -> a.hiddenAt() != null || a.movedOnHevyAt() != null)
                .map(RoutineArchive::routineId).collect(Collectors.toSet());
        Map<Long, String> folderTitles = reader.routineFolders(storedData.resourceJson(HevyResourceKind.ROUTINE_FOLDER))
                .stream().filter(f -> f.title() != null)
                .collect(Collectors.toMap(RoutineFolderDto::id, RoutineFolderDto::title));
        List<RoutineEditDto> routines = new ArrayList<>();
        Map<String, String> folders = new HashMap<>();
        for (String json : storedData.resourceJson(HevyResourceKind.ROUTINE)) {
            RoutineDetailsDto details = reader.routines(List.of(json)).getFirst();
            String folder = details.folderId() == null ? null : folderTitles.get(details.folderId());
            if (!gone.contains(details.id()) && !RoutineArchiveController.ARCHIVE_FOLDER.equalsIgnoreCase(folder)) {
                routines.add(reader.routineForEdit(json));
                folders.put(details.id(), folder);
            }
        }
        return Map.of("imported", ownRoutines.importFromHevy(routines, folders));
    }
}
