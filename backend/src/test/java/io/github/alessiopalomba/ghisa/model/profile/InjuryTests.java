package io.github.alessiopalomba.ghisa.model.profile;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryInputDto;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** The date rules of an injury, with invented data. */
class InjuryTests {

    private static final UUID ID = UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID USER = UUID.fromString("00000000-0000-0000-0000-000000000002");
    private static final Instant NOW = Instant.parse("2026-12-01T10:00:00Z");
    private static final LocalDate DAY_ONE = LocalDate.of(2026, 12, 1);
    private static final LocalDate DAY_TWO = LocalDate.of(2026, 12, 10);

    private static InjuryInputDto input(InjuryStatus status, Integer days, EstimateSource source) {
        return new InjuryInputDto(
                "  spalla destra  ",
                InjuryKind.TENDON,
                "  tendine  ",
                "dolore sopra la testa",
                status,
                List.of("shoulders", "triceps"),
                LocalDate.of(2026, 11, 28),
                days,
                source);
    }

    private static Injury created(Integer days, EstimateSource source) {
        return new Injury(ID, USER, input(InjuryStatus.ACTIVE, days, source), DAY_ONE, NOW);
    }

    @Test
    void takesTheValuesTrimsTheTextAndStampsTheEstimateDay() {
        Injury injury = created(21, EstimateSource.DOCTOR);

        assertThat(injury.id()).isEqualTo(ID);
        assertThat(injury.bodyArea()).isEqualTo("spalla destra");
        assertThat(injury.kind()).isEqualTo(InjuryKind.TENDON);
        assertThat(injury.description()).isEqualTo("tendine");
        assertThat(injury.currentCondition()).isEqualTo("dolore sopra la testa");
        assertThat(injury.status()).isEqualTo(InjuryStatus.ACTIVE);
        assertThat(injury.muscleGroups()).containsExactly("shoulders", "triceps");
        assertThat(injury.startedOn()).isEqualTo(LocalDate.of(2026, 11, 28));
        assertThat(injury.estimatedRecoveryDays()).isEqualTo(21);
        assertThat(injury.estimateSource()).isEqualTo(EstimateSource.DOCTOR);
        assertThat(injury.estimateSetOn()).isEqualTo(DAY_ONE);
        assertThat(injury.resolvedOn()).isNull();
    }

    @Test
    void blankTextsAreStoredAsNothing() {
        Injury injury = created(null, null);

        injury.apply(
                new InjuryInputDto(
                        "x", InjuryKind.OTHER, "   ", "", InjuryStatus.ACTIVE, List.of(), DAY_ONE, null, null),
                DAY_ONE,
                NOW);

        assertThat(injury.description()).isNull();
        assertThat(injury.currentCondition()).isNull();
        assertThat(injury.muscleGroups()).isEmpty();
    }

    @Test
    void theSameEstimateKeepsItsDay() {
        Injury injury = created(21, EstimateSource.DOCTOR);

        injury.apply(input(InjuryStatus.RECOVERING, 21, EstimateSource.DOCTOR), DAY_TWO, NOW);

        assertThat(injury.estimateSetOn()).isEqualTo(DAY_ONE);
        assertThat(injury.status()).isEqualTo(InjuryStatus.RECOVERING);
    }

    @Test
    void newDaysRestartTheCount() {
        Injury injury = created(21, EstimateSource.DOCTOR);

        injury.apply(input(InjuryStatus.ACTIVE, 30, EstimateSource.DOCTOR), DAY_TWO, NOW);

        assertThat(injury.estimateSetOn()).isEqualTo(DAY_TWO);
    }

    @Test
    void anotherSourceAloneRestartsTheCount() {
        Injury injury = created(14, EstimateSource.CLAUDE);

        injury.apply(input(InjuryStatus.ACTIVE, 14, EstimateSource.DOCTOR), DAY_TWO, NOW);

        assertThat(injury.estimateSetOn()).isEqualTo(DAY_TWO);
        assertThat(injury.estimateSource()).isEqualTo(EstimateSource.DOCTOR);
    }

    @Test
    void removingTheEstimateClearsItEvenWithALeftoverSource() {
        Injury injury = created(14, EstimateSource.CLAUDE);

        injury.apply(input(InjuryStatus.ACTIVE, null, EstimateSource.CLAUDE), DAY_TWO, NOW);

        assertThat(injury.estimatedRecoveryDays()).isNull();
        assertThat(injury.estimateSource()).isNull();
        assertThat(injury.estimateSetOn()).isNull();
    }

    @Test
    void anEstimateAddedLaterGetsTheDayItWasAdded() {
        Injury injury = created(null, null);

        injury.apply(input(InjuryStatus.ACTIVE, 7, EstimateSource.DOCTOR), DAY_TWO, NOW);

        assertThat(injury.estimateSetOn()).isEqualTo(DAY_TWO);
    }

    @Test
    void resolvingStampsTheDayOnceAndReopeningClearsIt() {
        Injury injury = created(null, null);

        injury.apply(input(InjuryStatus.RESOLVED, null, null), DAY_ONE, NOW);
        injury.apply(input(InjuryStatus.RESOLVED, null, null), DAY_TWO, NOW);
        assertThat(injury.resolvedOn()).as("the first day stays").isEqualTo(DAY_ONE);

        injury.apply(input(InjuryStatus.RECOVERING, null, null), DAY_TWO, NOW);
        assertThat(injury.resolvedOn()).isNull();
    }
}
