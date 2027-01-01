package io.github.alessiopalomba.ghisa.service.coach.parser;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryDto;
import io.github.alessiopalomba.ghisa.model.dto.week.MorningExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.week.ReviewDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionDto;
import io.github.alessiopalomba.ghisa.model.profile.InjuryKind;
import io.github.alessiopalomba.ghisa.model.profile.InjuryStatus;
import io.github.alessiopalomba.ghisa.model.week.RunKind;
import io.github.alessiopalomba.ghisa.model.week.SessionKind;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

/** Fixed cases of the limits of the weekly review. */
class ReviewParserTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final LocalDate TODAY = LocalDate.of(2026, 11, 15);
    private static final SessionDto LEGS = session(1, SessionKind.ROUTINE, "gambe", null, null);
    private static final SessionDto BACK = session(3, SessionKind.ROUTINE, "schiena", null, null);
    private static final SessionDto RUN = session(5, SessionKind.RUN, null, RunKind.TEMPO, 1200);
    private static final List<SessionDto> CURRENT = List.of(LEGS, BACK, RUN);
    private static final List<MorningExerciseDto> MORNING = List.of(new MorningExerciseDto("Plank", 2, null, 30));

    private static SessionDto session(
            Integer weekday, SessionKind kind, String routine, RunKind runKind, Integer seconds) {
        return new SessionDto(
                UUID.randomUUID(), weekday, LocalTime.of(18, 0), kind, routine, runKind, seconds, null, null);
    }

    private static ReviewDto review(Object schedule, Object morning, List<InjuryDto> injuries) {
        String text = "{\"answer\": \"Bene.\", \"schedule\": " + JSON.writeValueAsString(schedule) + ", \"morning\": "
                + JSON.writeValueAsString(morning) + "}";
        return ReviewParser.parse(text, 0.01, CURRENT, MORNING, injuries, List.of(), TODAY);
    }

    private static List<InjuryDto> injury() {
        return List.of(new InjuryDto(
                UUID.randomUUID(),
                "ginocchio",
                InjuryKind.MUSCLE,
                null,
                null,
                InjuryStatus.ACTIVE,
                List.of(),
                TODAY,
                null,
                null,
                null,
                null,
                null,
                null));
    }

    @Test
    void nothingToChangeStaysNull() {
        assertThat(review(null, null, List.of()).schedule()).isNull();
        ReviewDto same = review(CURRENT, MORNING, List.of());
        assertThat(same.schedule()).isNull();
        assertThat(same.morning()).isNull();
        assertThat(review(List.of(), List.of(), List.of()).morning()).isNull();
    }

    @Test
    void anUnchangedSessionKeepsItsCodeEvenWithoutIt() {
        SessionDto moved = new SessionDto(LEGS.id(), 2, LEGS.time(), LEGS.kind(), "gambe", null, null, null, null);
        SessionDto nameless = new SessionDto(null, 3, BACK.time(), BACK.kind(), "schiena", null, null, null, null);

        assertThat(review(List.of(moved, nameless, RUN), null, List.of()).schedule())
                .containsExactly(moved, BACK, RUN);
    }

    @Test
    void aRoutineNeverPlannedOrOneGoneDropsTheWholeProgram() {
        SessionDto foreign = session(2, SessionKind.ROUTINE, "altra", null, null);

        ReviewDto added = review(List.of(LEGS, BACK, RUN, foreign), null, List.of());
        ReviewDto lost = review(List.of(LEGS, RUN), null, List.of());

        assertThat(added.schedule()).isNull();
        assertThat(lost.schedule()).isNull();
        assertThat(lost.answer()).contains("scartato");
    }

    @Test
    void anUnreadableSessionDropsTheWholeProgram() {
        assertThat(review(List.of(LEGS, BACK, "boh"), null, List.of()).schedule())
                .isNull();
    }

    @Test
    void withAnInjuryNoIntervalsOrTempo() {
        ReviewDto review = review(CURRENT, null, injury());

        assertThat(review.schedule()).extracting(SessionDto::runKind).contains(RunKind.EASY);
        assertThat(review.schedule()).extracting(SessionDto::runKind).doesNotContain(RunKind.TEMPO);
        assertThat(review.answer()).contains("ridotto");
    }

    @Test
    void aRunDoesNotJumpPastTheLimit() {
        SessionDto longer =
                new SessionDto(RUN.id(), 5, RUN.time(), RUN.kind(), null, RunKind.TEMPO, 7200, 30_000.0, null);

        SessionDto held =
                review(List.of(LEGS, BACK, longer), null, List.of()).schedule().get(2);

        assertThat(held.durationSeconds()).isEqualTo(1800);
        assertThat(held.distanceMeters()).isEqualTo(5000);
    }

    @Test
    void oneInvalidExerciseDropsTheWholeMorningRoutine() {
        var asked = List.of(new MorningExerciseDto("Ponte", 3, 10, null), new MorningExerciseDto("Boh", 99, 10, null));

        ReviewDto review = review(null, asked, List.of());

        assertThat(review.morning()).isNull();
        assertThat(review.answer()).contains("scartato");
    }

    private static SessionDto run(Integer weekday, RunKind kind) {
        return session(weekday, SessionKind.RUN, null, kind, 600);
    }

    @Test
    void atMostOneMoreRunDay() {
        List<SessionDto> one = List.of(LEGS, BACK, RUN, run(2, RunKind.EASY));
        List<SessionDto> two = List.of(LEGS, BACK, RUN, run(2, RunKind.EASY), run(4, RunKind.EASY));

        assertThat(review(one, null, List.of()).schedule()).hasSize(4);
        assertThat(review(two, null, List.of()).schedule()).isNull();
        assertThat(review(List.of(LEGS, BACK, run(null, RunKind.EASY)), null, List.of())
                        .schedule())
                .isNull();
    }

    @Test
    void noMoreHardRunDaysThanBefore() {
        List<SessionDto> asked = List.of(LEGS, BACK, RUN, run(2, RunKind.INTERVALS));

        assertThat(review(asked, null, List.of()).schedule()).isNull();
    }
}
