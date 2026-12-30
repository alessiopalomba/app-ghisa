package io.github.alessiopalomba.ghisa.model.dto;

import java.util.List;
import java.util.Objects;
import org.jspecify.annotations.Nullable;

/** An exercise as Hevy defines it: name, kind, muscles and equipment. */
public record ExerciseTemplateDto(
        String id,
        String title,
        String type,
        @Nullable String primaryMuscleGroup,
        List<String> secondaryMuscleGroups,
        @Nullable String equipment,
        boolean custom) {

    public ExerciseTemplateDto {
        Objects.requireNonNull(id, "id");
        secondaryMuscleGroups = List.copyOf(secondaryMuscleGroups);
    }
}
