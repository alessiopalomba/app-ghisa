package io.github.alessiopalomba.ghisa.controller.routines;

import io.github.alessiopalomba.ghisa.controller.HevyStoredDataReader;
import io.github.alessiopalomba.ghisa.exception.HevyApiException;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineFolderDto;
import io.github.alessiopalomba.ghisa.model.hevy.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.routines.RoutineArchive;
import io.github.alessiopalomba.ghisa.service.hevy.StoredDataService;
import io.github.alessiopalomba.ghisa.service.routines.OwnRoutineService;
import io.github.alessiopalomba.ghisa.service.routines.RoutineArchiveService;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * The stored Hevy routines that can be copied into Ghisa: not those hidden or archived, nor those whose copy was
 * deleted. Never calls Hevy.
 */
@Component
public class HevyRoutineCandidates {

    private static final Logger LOG = LoggerFactory.getLogger(HevyRoutineCandidates.class);

    /** {@code folders}: routine id to folder title; {@code unreadable}: how many could not be read. */
    record Found(
            List<RoutineEditDto> routines,
            List<RoutineDetailsDto> details,
            Map<String, String> folders,
            int unreadable) {}

    private final StoredDataService storedData;
    private final HevyStoredDataReader reader;
    private final RoutineArchiveService archive;

    private final OwnRoutineService ownRoutines;

    HevyRoutineCandidates(
            StoredDataService storedData,
            HevyStoredDataReader reader,
            RoutineArchiveService archive,
            OwnRoutineService ownRoutines) {
        this.ownRoutines = ownRoutines;
        this.storedData = storedData;
        this.reader = reader;
        this.archive = archive;
    }

    /** Those not copied into Ghisa yet. */
    public List<RoutineDetailsDto> pending() {
        Set<String> copied = ownRoutines.all().stream()
                .map(OwnRoutineDto::sourceHevyId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        return find().details().stream().filter(r -> !copied.contains(r.id())).toList();
    }

    Found find() {
        Set<String> gone = archive.list().stream()
                .filter(a -> a.hiddenAt() != null || a.movedOnHevyAt() != null)
                .map(RoutineArchive::routineId)
                .collect(Collectors.toSet());
        Set<String> dismissed = ownRoutines.dismissed();
        Map<Long, String> folderTitles =
                reader.routineFolders(storedData.resourceJson(HevyResourceKind.ROUTINE_FOLDER)).stream()
                        .filter(f -> f.title() != null)
                        .collect(Collectors.toMap(RoutineFolderDto::id, RoutineFolderDto::title));
        List<RoutineEditDto> routines = new ArrayList<>();
        List<RoutineDetailsDto> found = new ArrayList<>();
        Map<String, String> folders = new HashMap<>();
        int unreadable = 0;
        for (String json : storedData.resourceJson(HevyResourceKind.ROUTINE)) {
            try {
                RoutineDetailsDto details = reader.routines(List.of(json)).getFirst();
                String folder = details.folderId() == null ? null : folderTitles.get(details.folderId());
                if (!gone.contains(details.id())
                        && !dismissed.contains(details.id())
                        && !RoutineArchiveController.ARCHIVE_FOLDER.equalsIgnoreCase(folder)) {
                    routines.add(reader.routineForEdit(json));
                    found.add(details);
                    folders.put(details.id(), folder);
                }
            } catch (HevyApiException e) {
                unreadable++;
                LOG.warn("Stored Hevy routine not imported: {}", e.getMessage());
            }
        }
        return new Found(routines, found, folders, unreadable);
    }
}
