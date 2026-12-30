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
import io.github.alessiopalomba.ghisa.controller.hevy.HevyRoutineJsonWriter;
import io.github.alessiopalomba.ghisa.model.dto.HevyResourceDto;
import io.github.alessiopalomba.ghisa.model.dto.HevyWorkoutDto;
import io.github.alessiopalomba.ghisa.model.dto.HevyWorkoutEventDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineUpdateRequestDto;
import io.github.alessiopalomba.ghisa.utils.RateLimitRetryPolicy;
import io.github.alessiopalomba.ghisa.utils.RetrySleeper;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.web.client.RestClient;

/**
 * Access to the Hevy public API: the entry point of {@code controller/hevy}. Everything is a GET, except
 * {@link #updateRoutine}, the one change we can send (ADR 0015, 0018).
 * <p>
 * Callers get complete lists: pages are walked and HTTP 429 is retried inside. The work is split by task
 * (ADR 0007, addendum): {@link HevyHttpClient} sends the requests, {@link HevyPageWalker} walks the pages,
 * {@link HevyResponseMapper} reads the JSON, {@link RateLimitRetryPolicy} decides about 429.
 */
public class HevyApiController {

    private final HevyPageWalker pageWalker;
    private final HevyResponseMapper responseMapper = new HevyResponseMapper();
    private final HevyRoutineJsonWriter routineWriter = new HevyRoutineJsonWriter();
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

    /** One routine, as Hevy has it now. */
    public HevyResourceDto fetchRoutine(String routineId) {
        String path = HEVY_ROUTINES_PATH + "/{id}";
        return responseMapper.routine(path, httpClient.get(path, routineId));
    }

    /** The body of a routine update, for the caller to record before sending it (ADR 0018). */
    /** Creates a routine (title and exercises, in Hevy's default folder). Sent once: see {@link HevyHttpClient#post}. */
    public HevyResourceDto createRoutine(String body) {
        return responseMapper.routine(HEVY_ROUTINES_PATH, httpClient.post(HEVY_ROUTINES_PATH, body));
    }

    /** Every routine folder of the user, all pages. */
    public List<HevyResourceDto> fetchAllRoutineFolders() {
        return pageWalker.fetchAll(
                HEVY_ROUTINE_FOLDERS_PATH, Map.of(), HEVY_PAGE_SIZE, responseMapper::routineFoldersPage);
    }

    /** Creates a routine folder and returns it. Sent once, like a routine creation. */
    public HevyResourceDto createRoutineFolder(String body) {
        return responseMapper.routineFolder(
                HEVY_ROUTINE_FOLDERS_PATH, httpClient.post(HEVY_ROUTINE_FOLDERS_PATH, body));
    }

    public String routineFolderBody(String title) {
        return routineWriter.folderBody(title);
    }

    /** The body of a routine creation inside a folder, for the caller to record before sending it. */
    public String routineCreateBody(RoutineUpdateRequestDto request, long folderId) {
        return routineWriter.createBody(request, folderId);
    }

    /** The body of a routine creation, for the caller to record before sending it. */
    public String routineCreateBody(RoutineUpdateRequestDto request) {
        return routineWriter.createBody(request);
    }

    /** The body of a routine update; {@code folderId} is the folder the routine is in now (null: none), sent back so it stays there. */
    public String routineUpdateBody(RoutineUpdateRequestDto request, Long folderId) {
        return routineWriter.updateBody(request, folderId);
    }

    /**
     * Replaces a routine on Hevy with the given body and returns the routine as Hevy now has it. The only change
     * this class can send (ADR 0015); the caller checks the write flag and the user's confirmation first.
     */
    public HevyResourceDto updateRoutine(String routineId, String body) {
        String path = HEVY_ROUTINES_PATH + "/{id}";
        return responseMapper.routine(path, httpClient.put(path, body, routineId));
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
