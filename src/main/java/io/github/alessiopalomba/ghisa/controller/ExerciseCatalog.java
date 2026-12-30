package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.model.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.dto.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.service.StoredDataService;
import java.util.List;
import org.springframework.stereotype.Component;

/**
 * The exercises the current user can use. Who has none of their own (no Hevy account) gets the catalogue of the
 * administrator's sync, without the custom ones: those are the administrator's personal data.
 */
@Component
public class ExerciseCatalog {

    private final StoredDataService storedData;
    private final HevyStoredDataReader reader;

    public ExerciseCatalog(StoredDataService storedData, HevyStoredDataReader reader) {
        this.storedData = storedData;
        this.reader = reader;
    }

    public List<ExerciseTemplateDto> list() {
        List<ExerciseTemplateDto> own =
                reader.exerciseTemplates(storedData.resourceJson(HevyResourceKind.EXERCISE_TEMPLATE));
        return own.isEmpty()
                ? reader.exerciseTemplates(storedData.ownerTemplateJson()).stream()
                        .filter(t -> !t.custom())
                        .toList()
                : own;
    }
}
