package io.github.alessiopalomba.ghisa.controller.exercises;

import io.github.alessiopalomba.ghisa.controller.HevyStoredDataReader;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.hevy.HevyResourceKind;
import io.github.alessiopalomba.ghisa.service.exercises.ExerciseLibrary;
import io.github.alessiopalomba.ghisa.service.hevy.StoredDataService;
import java.util.List;
import java.util.stream.Stream;
import org.springframework.stereotype.Component;

/**
 * The exercises the current user knows: Ghisa's catalogue (ADR 0042) plus Hevy's. Who has no Hevy exercises of their
 * own gets those of the administrator's sync, without the custom ones: those are the administrator's personal data.
 * Of Hevy's only the custom ones are selectable, the others serve to read what was recorded with them.
 */
@Component
public class ExerciseCatalog {

    private final StoredDataService storedData;
    private final HevyStoredDataReader reader;

    private final ExerciseLibrary library;

    public ExerciseCatalog(StoredDataService storedData, HevyStoredDataReader reader, ExerciseLibrary library) {
        this.library = library;
        this.storedData = storedData;
        this.reader = reader;
    }

    public List<ExerciseTemplateDto> list() {
        List<ExerciseTemplateDto> own =
                reader.exerciseTemplates(storedData.resourceJson(HevyResourceKind.EXERCISE_TEMPLATE));
        List<ExerciseTemplateDto> hevy = own.isEmpty()
                ? reader.exerciseTemplates(storedData.ownerTemplateJson()).stream()
                        .filter(t -> !t.custom())
                        .toList()
                : own;
        return Stream.concat(library.templates().stream(), hevy.stream()).toList();
    }
}
