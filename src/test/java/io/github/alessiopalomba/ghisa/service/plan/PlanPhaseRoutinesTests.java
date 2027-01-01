package io.github.alessiopalomba.ghisa.service.plan;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import io.github.alessiopalomba.ghisa.model.dto.plan.PhaseInputDto;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanDto;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanInputDto;
import io.github.alessiopalomba.ghisa.model.plan.PhaseKind;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;

/** The app links the routines of a new program to its phase all at once: none may be lost (issue #174). */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class PlanPhaseRoutinesTests {

    @Autowired
    private PlanService plans;

    @Autowired
    private JdbcClient jdbc;

    @BeforeEach
    void empty() {
        jdbc.sql("DELETE FROM plan_phase").update();
        jdbc.sql("DELETE FROM training_plan").update();
    }

    @Autowired
    private TransactionTemplate transaction;

    /** The phase is closed while a routine is being linked to it: the link must survive the close. */
    @Test
    void closingAPhaseKeepsARoutineLinkedAtTheSameMoment() throws Exception {
        PlanDto plan = plans.create(new PlanInputDto(
                "Anno", null, 3, null, List.of(new PhaseInputDto(PhaseKind.values()[0], "Base", 4, null))));
        var phase = plan.phases().getFirst().id();

        try (ExecutorService pool = Executors.newSingleThreadExecutor()) {
            var closing = transaction.execute(status -> {
                plans.addRoutine(plan.id(), phase, "late-routine");
                var close = CompletableFuture.runAsync(() -> plans.closeOpenPhase(plan.id(), phase), pool);
                // Long enough for the close to reach the phase; it waits there until this transaction ends.
                assertThat(close).failsWithin(Duration.ofMillis(500));
                return close;
            });
            closing.get();
        }

        assertThat(jdbc.sql("SELECT routine_ids FROM plan_phase")
                        .query(String.class)
                        .single())
                .isEqualTo("late-routine");
    }

    @Test
    void routinesLinkedAtTheSameMomentAreAllKept() throws Exception {
        PlanDto plan = plans.create(new PlanInputDto(
                "Anno", null, 3, null, List.of(new PhaseInputDto(PhaseKind.values()[0], "Base", 4, null))));
        var phase = plan.phases().getFirst().id();
        List<String> routines =
                IntStream.range(0, 8).mapToObj(i -> "routine-" + i).toList();
        var start = new CountDownLatch(1);

        try (ExecutorService pool = Executors.newFixedThreadPool(routines.size())) {
            var all = routines.stream()
                    .map(id -> CompletableFuture.runAsync(
                            () -> {
                                try {
                                    start.await();
                                } catch (InterruptedException e) {
                                    throw new IllegalStateException(e);
                                }
                                plans.addRoutine(plan.id(), phase, id);
                            },
                            pool))
                    .toList();
            start.countDown();
            CompletableFuture.allOf(all.toArray(CompletableFuture[]::new)).get();
        }

        assertThat(plans.active().orElseThrow().phases().getFirst().routineIds())
                .containsExactlyInAnyOrderElementsOf(routines);
    }
}
