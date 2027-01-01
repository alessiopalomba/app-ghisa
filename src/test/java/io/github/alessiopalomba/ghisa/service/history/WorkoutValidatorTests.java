package io.github.alessiopalomba.ghisa.service.history;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.dto.history.OwnWorkoutDto;
import io.github.alessiopalomba.ghisa.model.dto.history.SetDto;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class WorkoutValidatorTests {

    private static final Instant NOW = Instant.parse("2026-11-10T12:00:00Z");
    private static final Instant START = Instant.parse("2026-11-02T18:00:00Z");
    private static final String LONGEST = "x".repeat(200);

    private static OwnWorkoutDto workout(
            String title, String routineId, Instant start, Instant end, List<SetDto> sets) {
        return new OwnWorkoutDto(null, title, routineId, start, end, sets);
    }

    private static OwnWorkoutDto of(SetDto... sets) {
        return workout("T", null, START, START, Arrays.asList(sets));
    }

    private static SetDto set(int exercise, String template, String title, int index, String type) {
        return new SetDto(exercise, template, title, index, type, null, null, null, null, null, null);
    }

    private static SetDto measured(Double weight, Integer reps, Integer duration, Double distance, Double rpe) {
        return new SetDto(0, "t", "E", 0, "normal", weight, reps, duration, distance, rpe, null);
    }

    private static List<SetDto> sets(int count) {
        return IntStream.range(0, count)
                .mapToObj(i -> set(0, "t", "E", i, "normal"))
                .toList();
    }

    private static void accepted(OwnWorkoutDto workout) {
        assertThatCode(() -> WorkoutValidator.validate(workout, NOW)).doesNotThrowAnyException();
    }

    private static void refused(OwnWorkoutDto workout) {
        assertThatThrownBy(() -> WorkoutValidator.validate(workout, NOW)).isInstanceOf(InvalidRequestException.class);
    }

    @Test
    void acceptsTheLimits() {
        accepted(workout(LONGEST, LONGEST, START, START.plusSeconds(86_400), sets(200)));
        accepted(workout("T", null, NOW.plusSeconds(86_400), NOW.plusSeconds(86_400), sets(1)));
        accepted(of(measured(0.0, 0, 0, 0.0, 1.0)));
        accepted(of(measured(1000.0, 1000, 86_400, 1_000_000.0, 10.0)));
        accepted(of(
                set(0, LONGEST, LONGEST, 0, "warmup"), set(0, "t", "E", 1, "failure"), set(1, "t", "E", 0, "dropset")));
    }

    @Test
    void refusesBadTitlesAndRoutineIds() {
        for (String text : new String[] {null, " ", LONGEST + "x", "a\0b"}) {
            refused(workout(text, null, START, START, sets(1)));
        }
        refused(workout("T", " ", START, START, sets(1)));
        refused(workout("T", LONGEST + "x", START, START, sets(1)));
    }

    @Test
    void refusesBadTimes() {
        refused(workout("T", null, null, START, sets(1)));
        refused(workout("T", null, START, null, sets(1)));
        refused(workout("T", null, START, START.minusSeconds(1), sets(1)));
        refused(workout("T", null, START, START.plusSeconds(86_401), sets(1)));
        refused(workout("T", null, NOW.plusSeconds(86_401), NOW.plusSeconds(86_401), sets(1)));
    }

    @Test
    void refusesTimesBefore2000AndCompletionsFarFromTheWorkout() {
        Instant first = Instant.parse("2000-01-01T00:00:00Z");
        accepted(workout("T", null, first, first, sets(1)));
        refused(workout("T", null, first.minusSeconds(1), first, sets(1)));
        Instant end = START.plusSeconds(3600);
        accepted(workout("T", null, START, end, List.of(completed(START.minusSeconds(86_400)))));
        accepted(workout("T", null, START, end, List.of(completed(end.plusSeconds(86_400)))));
        refused(workout("T", null, START, end, List.of(completed(START.minusSeconds(86_401)))));
        refused(workout("T", null, START, end, List.of(completed(end.plusSeconds(86_401)))));
    }

    private static SetDto completed(Instant at) {
        return new SetDto(0, "t", "E", 0, "normal", null, null, null, null, null, at);
    }

    @Test
    void refusesHalfAUtf16PairButTakesAWholeOne() {
        accepted(workout("ok \uD83D\uDCAA", null, START, START, sets(1)));
        refused(workout("a\uD800b", null, START, START, sets(1)));
        refused(of(set(0, "t", "\uDC00", 0, "normal")));
    }

    @Test
    void refusesBadLists() {
        refused(workout("T", null, START, START, null));
        refused(workout("T", null, START, START, new ArrayList<>()));
        refused(workout("T", null, START, START, sets(201)));
        refused(workout("T", null, START, START, Collections.singletonList(null)));
        refused(of(set(0, "t", "E", 0, "normal"), set(0, "u", "F", 0, "warmup")));
    }

    @Test
    void refusesBadSets() {
        refused(of(set(-1, "t", "E", 0, "normal")));
        refused(of(set(0, "t", "E", -1, "normal")));
        refused(of(set(0, " ", "E", 0, "normal")));
        refused(of(set(0, null, "E", 0, "normal")));
        refused(of(set(0, "t", "", 0, "normal")));
        refused(of(set(0, "t", LONGEST + "x", 0, "normal")));
        refused(of(set(0, "t", "E", 0, "other")));
        refused(of(measured(-0.1, null, null, null, null)));
        refused(of(measured(1000.1, null, null, null, null)));
        refused(of(measured(null, -1, null, null, null)));
        refused(of(measured(null, 1001, null, null, null)));
        refused(of(measured(null, null, -1, null, null)));
        refused(of(measured(null, null, 86_401, null, null)));
        refused(of(measured(null, null, null, -0.1, null)));
        refused(of(measured(null, null, null, 1_000_000.1, null)));
        refused(of(measured(null, null, null, null, 0.9)));
        refused(of(measured(null, null, null, null, 10.1)));
    }
}
