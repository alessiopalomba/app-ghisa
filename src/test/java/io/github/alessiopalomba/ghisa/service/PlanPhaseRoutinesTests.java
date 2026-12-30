package io.github.alessiopalomba.ghisa.service;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import io.github.alessiopalomba.ghisa.model.PhaseKind;
import io.github.alessiopalomba.ghisa.model.dto.PhaseInputDto;
import io.github.alessiopalomba.ghisa.model.dto.PlanDto;
import io.github.alessiopalomba.ghisa.model.dto.PlanInputDto;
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
