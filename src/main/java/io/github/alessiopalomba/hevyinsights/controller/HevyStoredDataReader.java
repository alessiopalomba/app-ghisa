package io.github.alessiopalomba.hevyinsights.controller;

import io.github.alessiopalomba.hevyinsights.controller.hevy.HevyStoredJsonMapper;
import io.github.alessiopalomba.hevyinsights.model.dto.BodyMeasurementDto;
import io.github.alessiopalomba.hevyinsights.model.dto.ExerciseTemplateDto;
import io.github.alessiopalomba.hevyinsights.model.dto.RoutineDetailsDto;
import io.github.alessiopalomba.hevyinsights.model.dto.WorkoutDetailsDto;
import java.util.List;
import java.util.function.Function;
import org.springframework.stereotype.Component;

/**
 * Turns the original Hevy JSON we stored into our own DTOs: the second public entry point of
 * {@code controller/hevy} (next to {@link HevyApiController}), used by the REST controllers before they hand
 * the data to the metrics services. Hevy's JSON is thus still read only inside {@code controller/hevy}.
 */
@Component
public class HevyStoredDataReader {

    private final HevyStoredJsonMapper mapper = new HevyStoredJsonMapper();

    public List<WorkoutDetailsDto> workouts(List<String> json) {
        return read(json, mapper::workout);
    }

    public List<RoutineDetailsDto> routines(List<String> json) {
        return read(json, mapper::routine);
    }

    public List<ExerciseTemplateDto> exerciseTemplates(List<String> json) {
        return read(json, mapper::exerciseTemplate);
    }

    public List<BodyMeasurementDto> bodyMeasurements(List<String> json) {
        return read(json, mapper::bodyMeasurement);
    }

    private static <T> List<T> read(List<String> json, Function<String, T> mapper) {
        return json.stream().map(mapper).toList();
    }
}