package io.github.alessiopalomba.ghisa.model.dto.exercises;

import java.util.List;
import java.util.Objects;
import org.jspecify.annotations.Nullable;

/**
 * An exercise: name, kind, muscles and equipment, in Hevy's keys.
 *
 * @param selectable false for exercises kept only to read history: pickers and the coach leave them out
 * @param aliases other names the picker searches
 */
public record ExerciseTemplateDto(
        String id,
        String title,
        String type,
        @Nullable String primaryMuscleGroup,
        List<String> secondaryMuscleGroups,
        @Nullable String equipment,
        boolean custom,
        boolean selectable,
        List<String> aliases) {

    public ExerciseTemplateDto {
        Objects.requireNonNull(id, "id");
        secondaryMuscleGroups = List.copyOf(secondaryMuscleGroups);
        aliases = List.copyOf(aliases);
    }
}
