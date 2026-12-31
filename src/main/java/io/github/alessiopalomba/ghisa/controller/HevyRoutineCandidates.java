package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.exception.HevyApiException;
import io.github.alessiopalomba.ghisa.model.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.RoutineArchive;
import io.github.alessiopalomba.ghisa.model.dto.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineEditDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineFolderDto;
import io.github.alessiopalomba.ghisa.service.RoutineArchiveService;
import io.github.alessiopalomba.ghisa.service.StoredDataService;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/** The stored Hevy routines that can be copied into Ghisa: not those hidden or archived. Never calls Hevy. */
@Component
class HevyRoutineCandidates {

    private static final Logger LOG = LoggerFactory.getLogger(HevyRoutineCandidates.class);

    /** {@code folders}: routine id to folder title; {@code unreadable}: how many could not be read. */
    record Found(List<RoutineEditDto> routines, Map<String, String> folders, int unreadable) {}

    private final StoredDataService storedData;
    private final HevyStoredDataReader reader;
    private final RoutineArchiveService archive;

    HevyRoutineCandidates(StoredDataService storedData, HevyStoredDataReader reader, RoutineArchiveService archive) {
        this.storedData = storedData;
        this.reader = reader;
        this.archive = archive;
    }

    Found find() {
        Set<String> gone = archive.list().stream()
                .filter(a -> a.hiddenAt() != null || a.movedOnHevyAt() != null)
                .map(RoutineArchive::routineId)
                .collect(Collectors.toSet());
        Map<Long, String> folderTitles =
                reader.routineFolders(storedData.resourceJson(HevyResourceKind.ROUTINE_FOLDER)).stream()
                        .filter(f -> f.title() != null)
                        .collect(Collectors.toMap(RoutineFolderDto::id, RoutineFolderDto::title));
        List<RoutineEditDto> routines = new ArrayList<>();
        Map<String, String> folders = new HashMap<>();
        int unreadable = 0;
        for (String json : storedData.resourceJson(HevyResourceKind.ROUTINE)) {
            try {
                RoutineDetailsDto details = reader.routines(List.of(json)).getFirst();
                String folder = details.folderId() == null ? null : folderTitles.get(details.folderId());
                if (!gone.contains(details.id()) && !RoutineArchiveController.ARCHIVE_FOLDER.equalsIgnoreCase(folder)) {
                    routines.add(reader.routineForEdit(json));
                    folders.put(details.id(), folder);
                }
            } catch (HevyApiException e) {
                unreadable++;
                LOG.warn("Stored Hevy routine not imported: {}", e.getMessage());
            }
        }
        return new Found(routines, folders, unreadable);
    }
}
