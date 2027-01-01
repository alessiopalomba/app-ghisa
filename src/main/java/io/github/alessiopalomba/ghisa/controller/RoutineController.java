package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.dto.ExerciseGuideDto;
import io.github.alessiopalomba.ghisa.model.dto.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineEditDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineFolderDto;
import io.github.alessiopalomba.ghisa.service.StoredDataService;
import java.util.Comparator;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * The routines imported from Hevy, as last synced, and the exercises a routine can use. Read only: Ghisa never writes
 * to Hevy (ADR 0036).
 */
@RestController
@RequestMapping("/api")
public class RoutineController {

    /** Hevy's ids are UUIDs or short hex, ours are short slugs; anything else is not an id of ours. */
    private static final String ID = "{id:[A-Za-z0-9_-]{1,64}}";

    private final ExerciseCatalog catalog;
    private final HevyStoredDataReader reader;
    private final StoredDataService storedData;

    public RoutineController(HevyStoredDataReader reader, StoredDataService storedData, ExerciseCatalog catalog) {
        this.catalog = catalog;
        this.reader = reader;
        this.storedData = storedData;
    }

    /** Hevy's folders as last synced, in Hevy's order, for grouping the routines. */
    @GetMapping("/routine-folders")
    public List<RoutineFolderDto> folders() {
        return reader.routineFolders(storedData.resourceJson(HevyResourceKind.ROUTINE_FOLDER)).stream()
                .sorted(Comparator.comparing(RoutineFolderDto::index, Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(RoutineFolderDto::title, Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();
    }

    @GetMapping("/routines/" + ID)
    public RoutineEditDto get(@PathVariable("id") String id) {
        return storedData
                .resourceJson(HevyResourceKind.ROUTINE, id)
                .map(reader::routineForEdit)
                .orElseThrow(() -> new ResourceNotFoundException("No routine " + id));
    }

    /** Every exercise a routine can use: the picker of the editor. */
    @GetMapping("/exercise-templates")
    public List<ExerciseTemplateDto> templates() {
        return catalog.list();
    }

    @GetMapping("/exercise-templates/" + ID)
    public ExerciseGuideDto guide(@PathVariable("id") String id) {
        return catalog.list().stream()
                .filter(t -> t.id().equals(id))
                .findFirst()
                .map(t -> new ExerciseGuideDto(
                        t.id(),
                        t.title(),
                        null,
                        List.of(),
                        null,
                        t.equipment() == null ? List.of() : List.of(t.equipment()),
                        null))
                .orElseThrow(() -> new ResourceNotFoundException("No exercise " + id));
    }
}
