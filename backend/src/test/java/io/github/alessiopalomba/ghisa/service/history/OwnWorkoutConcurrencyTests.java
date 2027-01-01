package io.github.alessiopalomba.ghisa.service.history;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.dto.history.OwnWorkoutDto;
import io.github.alessiopalomba.ghisa.model.dto.history.SetDto;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

/** Two writes of the same workout at the same moment (a phone that sends twice), against a real Postgres. */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class OwnWorkoutConcurrencyTests {

    private static final int ROUNDS = 30;

    @Autowired
    private OwnWorkoutService service;

    @Autowired
    private JdbcClient jdbc;

    private static OwnWorkoutDto workout(int sets) {
        Instant start = Instant.parse("2026-11-09T18:00:00Z");
        return new OwnWorkoutDto(
                null,
                "T" + sets,
                null,
                start,
                start,
                IntStream.range(0, sets)
                        .mapToObj(i -> new SetDto(0, "t", "E", i, "normal", null, null, null, null, null, null))
                        .toList());
    }

    @Test
    void twoSavesLeaveTheSetsOfOneOfThem() throws Exception {
        try (ExecutorService threads = Executors.newFixedThreadPool(2)) {
            for (int round = 0; round < ROUNDS; round++) {
                UUID id = UUID.randomUUID();
                // Every other round the workout is already there.
                if (round % 2 == 0) {
                    service.save(id, workout(1));
                }

                together(threads, () -> service.save(id, workout(3)), () -> service.save(id, workout(8)));

                String title = jdbc.sql("SELECT title FROM workout WHERE id = ?")
                        .param(id)
                        .query(String.class)
                        .single();
                assertThat(List.of("T3 3", "T8 8")).contains(title + " " + count(id));
                service.delete(id);
            }
        }
    }

    @Test
    void aSaveAndADeleteBothSucceed() throws Exception {
        try (ExecutorService threads = Executors.newFixedThreadPool(2)) {
            for (int round = 0; round < ROUNDS; round++) {
                UUID id = UUID.randomUUID();
                service.save(id, workout(5));

                together(threads, () -> service.save(id, workout(8)), () -> service.delete(id));

                assertThat(count(id)).isIn(0L, 8L);
                try {
                    service.delete(id);
                } catch (ResourceNotFoundException gone) {
                    assertThat(count(id)).isZero();
                }
            }
        }
    }

    private long count(UUID id) {
        return jdbc.sql("SELECT count(*) FROM workout_set WHERE workout_id = ?")
                .param(id)
                .query(Long.class)
                .single();
    }

    /** Starts both at once; fails if either one does. */
    private static void together(ExecutorService threads, Runnable first, Runnable second) throws Exception {
        CyclicBarrier start = new CyclicBarrier(2);
        List<Future<?>> running = List.of(first, second).stream()
                .<Future<?>>map(task -> threads.submit(() -> {
                    start.await();
                    task.run();
                    return null;
                }))
                .toList();
        for (Future<?> done : running) {
            done.get();
        }
    }
}
