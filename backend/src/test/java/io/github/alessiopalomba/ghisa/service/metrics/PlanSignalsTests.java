package io.github.alessiopalomba.ghisa.service.metrics;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.model.dto.metrics.SignalDto;
import io.github.alessiopalomba.ghisa.model.dto.plan.PhaseState;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanDto;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanPhaseDto;
import io.github.alessiopalomba.ghisa.model.plan.PhaseKind;
import io.github.alessiopalomba.ghisa.model.plan.PlanStatus;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class PlanSignalsTests {

    private static final LocalDate TODAY = LocalDate.of(2026, 12, 23);

    private static PlanPhaseDto phase(
            int position, String name, PhaseState state, int daysLeft, List<String> routines) {
        return new PlanPhaseDto(
                UUID.randomUUID(),
                position,
                PhaseKind.ACCUMULATION,
                name,
                4,
                null,
                TODAY.minusDays(10),
                TODAY.plusDays(daysLeft),
                state,
                daysLeft,
                routines);
    }

    private static PlanDto plan(LocalDate start, LocalDate end, PlanStatus status, PlanPhaseDto... phases) {
        return new PlanDto(UUID.randomUUID(), "Anno", null, 4, start, end, status, List.of(phases));
    }

    private static List<String> codes(PlanDto plan) {
        return PlanSignals.of(plan, TODAY).stream().map(SignalDto::code).toList();
    }

    @Test
    void noPlanOrAFinishedOneSaysNothing() {
        assertThat(PlanSignals.of(null, TODAY)).isEmpty();
        assertThat(codes(plan(TODAY, TODAY, PlanStatus.ENDED, phase(0, "A", PhaseState.CURRENT, 0, List.of()))))
                .isEmpty();
    }

    @Test
    void aPhaseFarFromTheEndWithRoutinesIsQuiet() {
        assertThat(codes(plan(
                        TODAY.minusDays(10),
                        TODAY.plusDays(40),
                        PlanStatus.ACTIVE,
                        phase(0, "A", PhaseState.CURRENT, 8, List.of("r")))))
                .isEmpty();
    }

    @Test
    void aPhaseWithNoRoutinesIsAWarning() {
        List<SignalDto> signals = PlanSignals.of(
                plan(
                        TODAY,
                        TODAY.plusDays(40),
                        PlanStatus.ACTIVE,
                        phase(0, "Volume", PhaseState.CURRENT, 30, List.of())),
                TODAY);

        assertThat(signals).singleElement().satisfies(s -> {
            assertThat(s.code()).isEqualTo("PHASE_NO_ROUTINES");
            assertThat(s.title()).contains("Volume");
        });
    }

    @Test
    void aPhaseEndingInAWeekPointsToTheNextOne() {
        PlanPhaseDto next = new PlanPhaseDto(
                UUID.randomUUID(),
                1,
                PhaseKind.DELOAD,
                "Scarico",
                1,
                null,
                TODAY.plusDays(8),
                TODAY.plusDays(14),
                PhaseState.UPCOMING,
                14,
                List.of());
        PlanDto plan = plan(
                TODAY.minusDays(20),
                TODAY.plusDays(14),
                PlanStatus.ACTIVE,
                phase(0, "Volume", PhaseState.CURRENT, 7, List.of("r")),
                next);

        List<SignalDto> signals = PlanSignals.of(plan, TODAY);

        assertThat(signals).singleElement().satisfies(s -> {
            assertThat(s.code()).isEqualTo("PHASE_ENDING");
            assertThat(s.title()).isEqualTo("La fase «Volume» finisce tra 7 giorni");
            assertThat(s.detail()).contains("Scarico", "1 settimane");
        });
        assertThat(codes(plan(
                        TODAY,
                        TODAY,
                        PlanStatus.ACTIVE,
                        phase(0, "Volume", PhaseState.CURRENT, 8, List.of("r")),
                        next)))
                .as("8 days is not yet")
                .isEmpty();
    }

    @Test
    void theLastDayIsToday() {
        PlanPhaseDto next = new PlanPhaseDto(
                UUID.randomUUID(),
                1,
                PhaseKind.DELOAD,
                "Scarico",
                1,
                null,
                TODAY.plusDays(1),
                TODAY.plusDays(7),
                PhaseState.UPCOMING,
                7,
                List.of());

        assertThat(PlanSignals.of(
                        plan(
                                TODAY,
                                TODAY,
                                PlanStatus.ACTIVE,
                                phase(0, "Volume", PhaseState.CURRENT, 0, List.of("r")),
                                next),
                        TODAY))
                .singleElement()
                .satisfies(s -> assertThat(s.title()).endsWith("finisce oggi"));
    }

    @Test
    void theLastPhaseEndingAsksForTheNextPlan() {
        assertThat(PlanSignals.of(
                        plan(TODAY, TODAY, PlanStatus.ACTIVE, phase(0, "Volume", PhaseState.CURRENT, 3, List.of("r"))),
                        TODAY))
                .singleElement()
                .satisfies(s -> {
                    assertThat(s.code()).isEqualTo("PLAN_ENDING");
                    assertThat(s.title()).contains("ultima fase").contains("tra 3 giorni");
                });
    }

    @Test
    void aPlanNotStartedYetAndOneThatIsOver() {
        assertThat(PlanSignals.of(
                        plan(
                                TODAY.plusDays(5),
                                TODAY.plusDays(40),
                                PlanStatus.ACTIVE,
                                phase(0, "A", PhaseState.UPCOMING, 40, List.of())),
                        TODAY))
                .singleElement()
                .satisfies(s -> {
                    assertThat(s.code()).isEqualTo("PLAN_NOT_STARTED");
                    assertThat(s.detail()).contains("tra 5 giorni");
                });
        assertThat(PlanSignals.of(
                        plan(
                                TODAY.minusDays(40),
                                TODAY.minusDays(2),
                                PlanStatus.ACTIVE,
                                phase(0, "A", PhaseState.ENDED, -2, List.of())),
                        TODAY))
                .singleElement()
                .satisfies(s -> assertThat(s.code()).isEqualTo("PLAN_ENDED"));
    }
}
