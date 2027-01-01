package io.github.alessiopalomba.ghisa.controller.history;

import io.github.alessiopalomba.ghisa.controller.exercises.KnownExercises;
import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.dto.history.LastSetsDto;
import io.github.alessiopalomba.ghisa.model.dto.history.OwnWorkoutDto;
import io.github.alessiopalomba.ghisa.model.dto.history.SetDto;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailDto;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.service.history.OwnWorkoutService;
import io.github.alessiopalomba.ghisa.service.metrics.ExerciseMetricsService;
import io.github.alessiopalomba.ghisa.service.metrics.WorkoutMetricsService;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.ObjectReader;
import tools.jackson.databind.json.JsonMapper;

/** Recording workouts in Ghisa (ADR 0028). Never calls Hevy. */
@RestController
@RequestMapping("/api")
public class WorkoutController {

    /** Unlike the application's mapper, refuses 5.5 repetitions instead of cutting them to 5. */
    private static final ObjectReader BODY = JsonMapper.builder()
            .disable(DeserializationFeature.ACCEPT_FLOAT_AS_INT)
            .build()
            .readerFor(OwnWorkoutDto.class);

    private final OwnWorkoutService ownWorkouts;
    private final KnownExercises known;
    private final AllWorkouts allWorkouts;
    private final WorkoutMetricsService workoutMetrics;
    private final ExerciseMetricsService exerciseMetrics;

    public WorkoutController(
            OwnWorkoutService ownWorkouts,
            AllWorkouts allWorkouts,
            WorkoutMetricsService workoutMetrics,
            ExerciseMetricsService exerciseMetrics,
            KnownExercises known) {
        this.known = known;
        this.ownWorkouts = ownWorkouts;
        this.allWorkouts = allWorkouts;
        this.workoutMetrics = workoutMetrics;
        this.exerciseMetrics = exerciseMetrics;
    }

    @PutMapping(path = "/workouts/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public WorkoutDetailDto save(@PathVariable UUID id, @RequestBody byte[] body) {
        OwnWorkoutDto workout = read(body);
        if (workout.sets() != null) {
            known.require(workout.sets().stream().filter(Objects::nonNull).map(SetDto::templateId));
        }
        WorkoutDetailsDto saved = ownWorkouts.save(id, workout);
        return workoutMetrics.detail(List.of(saved), saved.id());
    }

    private static OwnWorkoutDto read(byte[] body) {
        try {
            OwnWorkoutDto workout = BODY.readValue(body);
            if (workout != null) {
                return workout;
            }
        } catch (JacksonException e) {
            // Jackson's message may quote what the user sent: it goes neither to the answer nor to the log.
        }
        throw new InvalidRequestException("The body is not a workout: check the fields and their types");
    }

    @DeleteMapping("/workouts/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        ownWorkouts.delete(id);
    }

    @GetMapping("/workouts/export")
    public List<OwnWorkoutDto> export() {
        return ownWorkouts.export();
    }

    @GetMapping("/last-sets")
    public List<LastSetsDto> lastSets() {
        return exerciseMetrics.lastSets(allWorkouts.list());
    }
}
