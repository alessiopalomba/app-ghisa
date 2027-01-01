package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.controller.hevy.HevyStoredJsonMapper;
import io.github.alessiopalomba.ghisa.controller.hevy.HevyStoredRoutineMapper;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.BodyMeasurementDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineFolderDto;
import io.github.alessiopalomba.ghisa.service.hevy.HevyLinks;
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
    private final HevyStoredRoutineMapper routineMapper = new HevyStoredRoutineMapper();

    public List<WorkoutDetailsDto> workouts(List<String> json) {
        return read(json, mapper::workout);
    }

    public List<RoutineDetailsDto> routines(List<String> json) {
        return read(json, mapper::routine).stream().map(HevyLinks::linked).toList();
    }

    public List<RoutineFolderDto> routineFolders(List<String> json) {
        return read(json, mapper::routineFolder);
    }

    public RoutineEditDto routineForEdit(String json) {
        return HevyLinks.linked(routineMapper.routine(json));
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
