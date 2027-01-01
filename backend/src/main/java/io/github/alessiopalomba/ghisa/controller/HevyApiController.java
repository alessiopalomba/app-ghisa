package io.github.alessiopalomba.ghisa.controller;

import static io.github.alessiopalomba.ghisa.utils.Constants.HEVY_BODY_MEASUREMENTS_PATH;
import static io.github.alessiopalomba.ghisa.utils.Constants.HEVY_EXERCISE_TEMPLATES_PATH;
import static io.github.alessiopalomba.ghisa.utils.Constants.HEVY_PAGE_SIZE;
import static io.github.alessiopalomba.ghisa.utils.Constants.HEVY_ROUTINES_PATH;
import static io.github.alessiopalomba.ghisa.utils.Constants.HEVY_ROUTINE_FOLDERS_PATH;
import static io.github.alessiopalomba.ghisa.utils.Constants.HEVY_TEMPLATES_PAGE_SIZE;
import static io.github.alessiopalomba.ghisa.utils.Constants.HEVY_WORKOUTS_PATH;
import static io.github.alessiopalomba.ghisa.utils.Constants.HEVY_WORKOUT_EVENTS_PATH;

import io.github.alessiopalomba.ghisa.controller.hevy.HevyHttpClient;
import io.github.alessiopalomba.ghisa.controller.hevy.HevyPageWalker;
import io.github.alessiopalomba.ghisa.controller.hevy.HevyResponseMapper;
import io.github.alessiopalomba.ghisa.model.dto.hevy.HevyResourceDto;
import io.github.alessiopalomba.ghisa.model.dto.hevy.HevyWorkoutDto;
import io.github.alessiopalomba.ghisa.model.dto.hevy.HevyWorkoutEventDto;
import io.github.alessiopalomba.ghisa.utils.RateLimitRetryPolicy;
import io.github.alessiopalomba.ghisa.utils.RetrySleeper;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.web.client.RestClient;

/**
 * Access to the Hevy public API: the entry point of {@code controller/hevy}. Everything is a GET: Ghisa only reads from
 * Hevy (ADR 0036).
 * <p>
 * Callers get complete lists: pages are walked and HTTP 429 is retried inside. The work is split by task
 * (ADR 0007, addendum): {@link HevyHttpClient} sends the requests, {@link HevyPageWalker} walks the pages,
 * {@link HevyResponseMapper} reads the JSON, {@link RateLimitRetryPolicy} decides about 429.
 */
public class HevyApiController {

    private final HevyPageWalker pageWalker;
    private final HevyResponseMapper responseMapper = new HevyResponseMapper();
    private final HevyHttpClient httpClient;

    public HevyApiController(RestClient restClient, RetrySleeper sleeper, int maxRateLimitAttempts) {
        RateLimitRetryPolicy retryPolicy = new RateLimitRetryPolicy(maxRateLimitAttempts);
        this.httpClient = new HevyHttpClient(restClient, sleeper, retryPolicy);
        this.pageWalker = new HevyPageWalker(httpClient);
    }

    /** Every workout of the user, all pages. */
    public List<HevyWorkoutDto> fetchAllWorkouts() {
        return pageWalker.fetchAll(HEVY_WORKOUTS_PATH, Map.of(), HEVY_PAGE_SIZE, responseMapper::workoutsPage);
    }

    /** Every routine of the user, all pages. */
    public List<HevyResourceDto> fetchAllRoutines() {
        return pageWalker.fetchAll(HEVY_ROUTINES_PATH, Map.of(), HEVY_PAGE_SIZE, responseMapper::routinesPage);
    }

    /** Every routine folder of the user, all pages. */
    public List<HevyResourceDto> fetchAllRoutineFolders() {
        return pageWalker.fetchAll(
                HEVY_ROUTINE_FOLDERS_PATH, Map.of(), HEVY_PAGE_SIZE, responseMapper::routineFoldersPage);
    }

    /** Every body measurement of the user, all pages. */
    public List<HevyResourceDto> fetchAllBodyMeasurements() {
        return pageWalker.fetchAll(
                HEVY_BODY_MEASUREMENTS_PATH, Map.of(), HEVY_PAGE_SIZE, responseMapper::bodyMeasurementsPage);
    }

    /** Every exercise template available to the user (Hevy's own and the custom ones), all pages. */
    public List<HevyResourceDto> fetchAllExerciseTemplates() {
        return pageWalker.fetchAll(
                HEVY_EXERCISE_TEMPLATES_PATH,
                Map.of(),
                HEVY_TEMPLATES_PAGE_SIZE,
                responseMapper::exerciseTemplatesPage);
    }

    /**
     * Workout updates and deletions since the given time, all pages, in the order Hevy returns
     * them (documented as newest first).
     */
    public List<HevyWorkoutEventDto> fetchWorkoutEventsSince(Instant since) {
        return pageWalker.fetchAll(
                HEVY_WORKOUT_EVENTS_PATH,
                Map.of("since", since.toString()),
                HEVY_PAGE_SIZE,
                responseMapper::workoutEventsPage);
    }
}
