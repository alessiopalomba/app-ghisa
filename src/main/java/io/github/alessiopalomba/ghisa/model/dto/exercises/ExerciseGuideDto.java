package io.github.alessiopalomba.ghisa.model.dto.exercises;

import java.util.List;
import java.util.Objects;
import org.jspecify.annotations.Nullable;

/**
 * How to do an exercise. Only Ghisa's catalogue has text: for the others the optional fields are null or empty.
 *
 * @param difficulty beginner, intermediate or advanced
 * @param equipment Hevy's keys, as in {@link ExerciseTemplateDto}
 * @param attribution who wrote the text, without the licence link
 */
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
