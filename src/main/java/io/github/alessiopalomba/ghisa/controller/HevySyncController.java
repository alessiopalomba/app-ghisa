package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.config.HevyApiProperties;
import io.github.alessiopalomba.ghisa.model.hevy.HevyResourceKind;
import io.github.alessiopalomba.ghisa.service.hevy.HevyResourceSyncService;
import io.github.alessiopalomba.ghisa.service.hevy.HevySyncService;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Starts the Hevy sync (ADR 0008, E1 + E2): shortly after startup, then at a fixed interval counted from the
 * end of the previous run. The interval is not aligned to the clock, so calls never fall exactly on xx:00,
 * as Hevy asks.
 * <p>
 * The schedule only keeps up to date a copy the user asked for: with no sync state (new database, or after a
 * reset) it does nothing. {@link #synchronize} is the explicit import and "Sincronizza ora" (ADR 0018). Both are
 * synchronized, so a manual run, a scheduled one and a reset never overlap.
 * <p>
 * Reads from Hevy through {@link HevyApiController} and hands the data to {@link HevySyncService}, which
 * stores it (ADR 0007).
 */
@Component
public class HevySyncController {

    private static final Logger LOG = LoggerFactory.getLogger(HevySyncController.class);

    private final HevyApiController hevyApi;
    private final HevySyncService syncService;
    private final HevyResourceSyncService resourceSync;
    private final HevyApiProperties hevyApiProperties;
    private final Clock clock;

    public HevySyncController(
            HevyApiController hevyApi,
            HevySyncService syncService,
            HevyResourceSyncService resourceSync,
            HevyApiProperties hevyApiProperties,
            Clock clock) {
        this.hevyApi = hevyApi;
        this.syncService = syncService;
        this.resourceSync = resourceSync;
        this.hevyApiProperties = hevyApiProperties;
        this.clock = clock;
    }

    @Scheduled(initialDelayString = "${ghisa.sync.initial-delay}", fixedDelayString = "${ghisa.sync.interval}")
    public synchronized void synchronizeIfImported() {
        if (syncService.lastSyncStart().isEmpty()) {
            LOG.info("Hevy sync skipped: nothing imported yet");
            return;
        }
        synchronize();
    }

    public synchronized void synchronize() {
        if (!hevyApiProperties.hasKey()) {
            LOG.warn("Hevy sync skipped: HEVY_API_KEY is not set");
            return;
        }
        // Whole seconds: Hevy documents `since` only in that form (default 1970-01-01T00:00:00Z). Rounding down
        // only re-reads up to one second of changes, which the idempotent store ignores.
        Instant startedAt = clock.instant().truncatedTo(ChronoUnit.SECONDS);
        Optional<Instant> since = syncService.lastSyncStart();
        if (since.isEmpty()) {
            var allWorkouts = hevyApi.fetchAllWorkouts();
            syncService.storeFullLoad(allWorkouts, startedAt);
            LOG.info("Hevy sync: first full load, {} workouts", allWorkouts.size());
        } else {
            var events = hevyApi.fetchWorkoutEventsSince(since.get());
            syncService.applyEvents(events, startedAt);
            LOG.info("Hevy sync: {} events since {}", events.size(), since.get());
        }
        syncReferenceData();
    }

    /** Runs {@code action} with no synchronization under way, and none starting until it ends. */
    public synchronized void exclusively(Runnable action) {
        action.run();
    }

    /** Routines, body measurements and exercise templates have no change events: always the complete set. */
    private void syncReferenceData() {
        var routines = hevyApi.fetchAllRoutines();
        resourceSync.replaceAll(HevyResourceKind.ROUTINE, routines);
        var folders = hevyApi.fetchAllRoutineFolders();
        resourceSync.replaceAll(HevyResourceKind.ROUTINE_FOLDER, folders);
        var measurements = hevyApi.fetchAllBodyMeasurements();
        resourceSync.replaceAll(HevyResourceKind.BODY_MEASUREMENT, measurements);
        var templates = hevyApi.fetchAllExerciseTemplates();
        resourceSync.replaceAll(HevyResourceKind.EXERCISE_TEMPLATE, templates);
        LOG.info(
                "Hevy sync: {} routines in {} folders, {} body measurements, {} exercise templates",
                routines.size(),
                folders.size(),
                measurements.size(),
                templates.size());
    }
}
