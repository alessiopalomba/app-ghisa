package io.github.alessiopalomba.ghisa.service.exercises;

import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseGuideDto;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

/**
 * Ghisa's own exercises and how to do them, the same for every user: read once from the file that
 * {@code scripts/build-catalog.py} generates (ADR 0042).
 */
@Service
public class ExerciseLibrary {

    private static final String FILE = "catalog/exercises.json";

    private record Entry(
            String id,
            String title,
            String type,
            String primaryMuscleGroup,
            List<String> secondaryMuscleGroups,
            String equipment,
            List<String> aliases,
            boolean basic,
            String description,
            List<String> instructions,
            String difficulty,
            String attribution) {

        ExerciseTemplateDto template() {
            return new ExerciseTemplateDto(
                    id, title, type, primaryMuscleGroup, secondaryMuscleGroups, equipment, false, true, aliases);
        }

        ExerciseGuideDto guide() {
            return new ExerciseGuideDto(
                    id, title, description, instructions, difficulty, List.of(equipment), attribution);
        }
    }

    private final Map<String, Entry> byId = new LinkedHashMap<>();
    private final List<ExerciseTemplateDto> templates;

    public ExerciseLibrary() {
        try (InputStream file = new ClassPathResource(FILE).getInputStream()) {
            Arrays.stream(JsonMapper.builder().build().readValue(file, Entry[].class))
                    .forEach(entry -> byId.put(entry.id(), entry));
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot read " + FILE, e);
        }
        templates = byId.values().stream().map(Entry::template).toList();
    }

    /** By title. */
    public List<ExerciseTemplateDto> templates() {
        return templates;
    }

    /** The common exercises, the few the coach is told about. */
    public List<ExerciseTemplateDto> basics() {
        return byId.values().stream().filter(Entry::basic).map(Entry::template).toList();
    }

    /** How to do {@code exercise}: Ghisa has text only for its own, of the others it knows the equipment. */
    public ExerciseGuideDto guide(ExerciseTemplateDto exercise) {
        Entry own = byId.get(exercise.id());
        if (own != null) {
            return own.guide();
        }
        String equipment = exercise.equipment();
        return new ExerciseGuideDto(
                exercise.id(),
                exercise.title(),
                null,
                List.of(),
                null,
                equipment == null ? List.of() : List.of(equipment),
                null);
    }
}
