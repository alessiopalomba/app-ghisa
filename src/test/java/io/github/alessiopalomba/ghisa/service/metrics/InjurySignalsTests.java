package io.github.alessiopalomba.ghisa.service.metrics;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseSummaryDto;
import io.github.alessiopalomba.ghisa.model.dto.metrics.SignalDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryDto;
import io.github.alessiopalomba.ghisa.model.metrics.SignalLevel;
import io.github.alessiopalomba.ghisa.model.profile.EstimateSource;
import io.github.alessiopalomba.ghisa.model.profile.InjuryKind;
import io.github.alessiopalomba.ghisa.model.profile.InjuryStatus;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class InjurySignalsTests {

    private static InjuryDto injury(
            InjuryStatus status,
            String condition,
            Integer days,
            EstimateSource source,
            Integer daysLeft,
            String... muscles) {
        LocalDate set = LocalDate.of(2026, 12, 1);
        return new InjuryDto(
                UUID.randomUUID(),
                "spalla destra",
                InjuryKind.TENDON,
                null,
                condition,
                status,
                List.of(muscles),
                LocalDate.of(2026, 11, 25),
                days,
                source,
                days == null ? null : set,
                days == null ? null : set.plusDays(days),
                daysLeft,
                null);
    }

    private static ExerciseSummaryDto exercise(String title, String muscle) {
        return new ExerciseSummaryDto(title, title, muscle, List.of(), 3, 50, 60, 1000, LocalDate.of(2026, 12, 10));
    }

    @Test
    void withoutAnEstimateTheUserIsTold() {
        List<SignalDto> signals =
                InjurySignals.of(List.of(injury(InjuryStatus.ACTIVE, "Dolore a riposo.", null, null, null)), List.of());

        assertThat(signals).singleElement().satisfies(s -> {
            assertThat(s.code()).isEqualTo("INJURY");
            assertThat(s.level()).isEqualTo(SignalLevel.INFO);
            assertThat(s.title()).isEqualTo("Infortunio in corso: spalla destra");
            assertThat(s.detail())
                    .isEqualTo("Dolore a riposo. Nessuna stima dei tempi: chiedila al medico o a Claude.");
        });
    }

    @Test
    void aDoctorsEstimateShowsTheReturnDate() {
        SignalDto s = InjurySignals.of(
                        List.of(injury(InjuryStatus.RECOVERING, null, 21, EstimateSource.DOCTOR, 5)), List.of())
                .getFirst();

        assertThat(s.title()).isEqualTo("Infortunio in recupero: spalla destra");
        assertThat(s.detail())
                .isEqualTo(
                        "Stima del medico: 21 giorni dal 1 dic 2026, rientro previsto il 22 dic 2026 (tra 5 giorni).");
        assertThat(s.level()).isEqualTo(SignalLevel.INFO);
    }

    @Test
    void claudesEstimateIsLabelledAsNotMedical() {
        SignalDto s = InjurySignals.of(
                        List.of(injury(InjuryStatus.ACTIVE, null, 14, EstimateSource.CLAUDE, 3)), List.of())
                .getFirst();

        assertThat(s.detail()).startsWith("Stima di Claude, non medica: 14 giorni");
    }

    @Test
    void aPassedReturnDateSendsTheUserBackToTheDoctor() {
        SignalDto s = InjurySignals.of(
                        List.of(injury(InjuryStatus.ACTIVE, null, 7, EstimateSource.DOCTOR, -2)), List.of())
                .getFirst();

        assertThat(s.level()).isEqualTo(SignalLevel.WARN);
        assertThat(s.detail()).endsWith("La data prevista è passata da 2 giorni: fai il punto con il medico.");
    }

    @Test
    void recentExercisesOnTheInjuredMuscleAreListedWithAWarning() {
        List<SignalDto> signals = InjurySignals.of(
                List.of(injury(InjuryStatus.ACTIVE, null, null, null, null, "shoulders", "triceps")),
                List.of(
                        exercise("Shoulder Press", "shoulders"), exercise("Squat", "quadriceps"),
                        exercise("Plank", null), exercise("Pushdown", "triceps")));

        assertThat(signals).extracting(SignalDto::code).containsExactly("INJURY", "INJURY_EXERCISES");
        SignalDto affected = signals.get(1);
        assertThat(affected.level()).isEqualTo(SignalLevel.WARN);
        assertThat(affected.title()).isEqualTo("Esercizi che lavorano la zona: spalla destra");
        assertThat(affected.detail()).isEqualTo("Shoulder Press, Pushdown. Chiedi al medico se e come farli.");
    }

    @Test
    void atMostFiveExercisesAreListed() {
        List<ExerciseSummaryDto> many = List.of(
                exercise("A", "chest"),
                exercise("B", "chest"),
                exercise("C", "chest"),
                exercise("D", "chest"),
                exercise("E", "chest"),
                exercise("F", "chest"));

        SignalDto affected = InjurySignals.of(
                        List.of(injury(InjuryStatus.ACTIVE, null, null, null, null, "chest")), many)
                .get(1);

        assertThat(affected.detail()).startsWith("A, B, C, D, E.");
    }

    @Test
    void injuredMusclesAreTheUnionOfAllOpenInjuries() {
        assertThat(InjurySignals.injuredMuscles(List.of(
                        injury(InjuryStatus.ACTIVE, null, null, null, null, "chest"),
                        injury(InjuryStatus.RECOVERING, null, null, null, null, "chest", "lats"))))
                .containsExactlyInAnyOrder("chest", "lats");
        assertThat(InjurySignals.injuredMuscles(List.of())).isEmpty();
    }

    @Test
    void returningTodayIsNotYetOverdue() {
        SignalDto s = InjurySignals.of(
                        List.of(injury(InjuryStatus.ACTIVE, null, 7, EstimateSource.DOCTOR, 0)), List.of())
                .getFirst();

        assertThat(s.level()).isEqualTo(SignalLevel.INFO);
        assertThat(s.detail()).endsWith("(tra 0 giorni).");
    }
}
