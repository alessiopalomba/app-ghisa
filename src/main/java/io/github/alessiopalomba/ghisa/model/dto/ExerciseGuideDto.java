package io.github.alessiopalomba.ghisa.model.dto;

import java.util.List;
import java.util.Objects;
import org.jspecify.annotations.Nullable;

/** How to do an exercise. Only Ghisa's catalogue has text: for the others the optional fields are null or empty. */
public record ExerciseGuideDto(
        String id,
        String title,
        @Nullable String description,
        List<String> instructions,
        @Nullable String difficulty,
        List<String> equipment,
        @Nullable String attribution) {

    public ExerciseGuideDto {
        Objects.requireNonNull(id, "id");
        instructions = List.copyOf(instructions);
        equipment = List.copyOf(equipment);
    }
}
