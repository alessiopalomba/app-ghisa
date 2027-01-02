package io.github.alessiopalomba.ghisa.service.week;

import static io.github.alessiopalomba.ghisa.model.week.AgendaStatus.DONE;
import static io.github.alessiopalomba.ghisa.model.week.AgendaStatus.MOVED;
import static io.github.alessiopalomba.ghisa.model.week.AgendaStatus.PENDING;
import static io.github.alessiopalomba.ghisa.model.week.AgendaStatus.SKIPPED;
import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.model.dto.week.AgendaItemDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionChoiceDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionVersionDto;
import io.github.alessiopalomba.ghisa.model.week.RunKind;
import io.github.alessiopalomba.ghisa.model.week.SessionKind;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;

/** The slips of the weekly program (ADR 0033), with invented routines A, B, C on Monday, Wednesday and Friday. */
class AgendaTests {

    /** A Monday. */
    private static final LocalDate START = LocalDate.of(2026, 11, 2);

    private final List<SessionVersionDto> program = week(START, null, 1, 3, 5);
    private final Map<LocalDate, List<String>> workouts = new java.util.HashMap<>();
    private final List<SessionChoiceDto> choices = new ArrayList<>();

    @Test
    void severalMissedInARowKeepTheSameRoutineNextAndNoneIsLost() {
        List<AgendaItemDto> days = agenda(day(9), day(13));

        assertThat(line(days))
                .containsExactly(
                        "2 A MOVED>9", "4 A MOVED>9", "6 A MOVED>9", "9 A PENDING", "11 B PENDING", "13 C PENDING");
    }

    @Test
    void weeksNeverOpenedAreWorkedOutWhenTheAppComesBack() {
        workouts.put(day(2), List.of("A"));

        List<AgendaItemDto> days = agenda(day(25), day(30));

        assertThat(line(days.stream().filter(i -> !i.date().isBefore(day(25))).toList()))
                .containsExactly("25 B PENDING", "27 C PENDING", "30 A PENDING");
        assertThat(days.stream().filter(i -> i.status() == MOVED)).hasSize(9);
    }

    @Test
    void doneLateOrAtAnotherHourCounts() {
        workouts.put(day(3), List.of("A"));

        List<AgendaItemDto> days = agenda(day(4), day(6));

        assertThat(line(days)).containsExactly("2 A MOVED>3", "4 B PENDING", "6 C PENDING");
        assertThat(days.getFirst().recoverOn()).isNull();
    }

    @Test
    void oneDoneOutOfTurnIsNotProposedAgain() {
        workouts.put(day(2), List.of("B"));

        assertThat(line(agenda(day(3), day(9))))
                .containsExactly("2 B DONE", "4 A PENDING", "6 C PENDING", "9 A PENDING");
    }

    @Test
    void aWorkoutOfAnImportedCopyCountsForItsOriginal() {
        workouts.put(day(2), List.of("copy-of-A"));

        List<AgendaItemDto> days =
                Agenda.of(program, done(), day(3), day(2), day(4), Map.of("A", "copy-of-A"), Set.of());

        assertThat(line(days)).containsExactly("2 copy-of-A DONE", "4 B PENDING");
    }

    @Test
    void changingTheProgramKeepsThePastAndTheRoutineThatIsNext() {
        workouts.put(day(2), List.of("A"));
        List<SessionVersionDto> changed = new ArrayList<>(week(START, day(9), 1, 3, 5));
        changed.addAll(week(day(9), null, 2, 4, 6));

        List<AgendaItemDto> days = Agenda.of(changed, done(), day(9), day(2), day(14), Map.of(), Set.of());

        // Wednesday and Friday were missed: B is still next on the new days.
        assertThat(line(days))
                .containsExactly(
                        "2 A DONE", "4 B MOVED>10", "6 B MOVED>10", "10 B PENDING", "12 C PENDING", "14 A PENDING");
    }

    @Test
    void runsAndTheMorningRoutineNeverMove() {
        List<SessionVersionDto> mixed = List.of(
                version(session(1, null, "07:00", SessionKind.MORNING, null), START, null),
                version(session(2, 2, "18:00", SessionKind.RUN, null), START, null));
        Agenda.Done done = new Agenda.Done(Map.of(), Map.of(day(10), 1), Set.of(day(2)), List.of());

        List<AgendaItemDto> days = Agenda.of(mixed, done, day(10), day(2), day(10), Map.of(), Set.of());

        assertThat(days)
                .filteredOn(i -> i.session().kind() == SessionKind.RUN)
                .extracting(AgendaItemDto::status, AgendaItemDto::movedTo, AgendaItemDto::recoverOn)
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple(SKIPPED, null, null),
                        org.assertj.core.groups.Tuple.tuple(DONE, null, null));
        assertThat(days)
                .filteredOn(i -> i.session().kind() == SessionKind.MORNING)
                .extracting(AgendaItemDto::status)
                .startsWith(DONE, SKIPPED)
                .endsWith(PENDING);
    }

    @Test
    void theDayAfterAMissAsksWhetherItCanBeMadeUp() {
        AgendaItemDto monday = agenda(day(3), day(6)).getFirst();

        assertThat(monday.recoverOn()).isEqualTo(day(3));
        assertThat(monday.recover()).isNull();
        // Until answered the plan shows the slip.
        assertThat(line(agenda(day(3), day(6)))).containsExactly("2 A MOVED>4", "4 A PENDING", "6 B PENDING");
    }

    @Test
    void yesPutsItOnTheFreeDayAndNothingElseMoves() {
        choices.add(choice(day(2), false, true, day(3)));

        List<AgendaItemDto> days = agenda(day(3), day(6));

        assertThat(line(days)).containsExactly("2 A MOVED>3", "3 A PENDING", "4 B PENDING", "6 C PENDING");
        assertThat(days.get(1).recovery()).isTrue();
        assertThat(days.getFirst().recoverOn()).isEqualTo(day(3));
    }

    @Test
    void aMissedRecoverySlipsWithoutAskingAgain() {
        choices.add(choice(day(2), false, true, day(3)));

        List<AgendaItemDto> days = agenda(day(4), day(6));

        assertThat(line(days)).containsExactly("2 A MOVED>4", "3 A MOVED>4", "4 A PENDING", "6 B PENDING");
        assertThat(days).extracting(AgendaItemDto::recoverOn).containsOnlyNulls();
    }

    @Test
    void noSlipsAndCanStillBeChanged() {
        choices.add(choice(day(2), false, false, null));

        List<AgendaItemDto> days = agenda(day(3), day(4));

        assertThat(line(days)).containsExactly("2 A MOVED>4", "4 A PENDING");
        assertThat(days.getFirst().recover()).isFalse();
        assertThat(days.getFirst().recoverOn()).isEqualTo(day(3));
    }

    @Test
    void skippingByHandAsksAtOnce() {
        choices.add(choice(day(2), true, null, null));

        List<AgendaItemDto> days = agenda(day(2), day(4));

        assertThat(line(days)).containsExactly("2 A SKIPPED>4", "4 A PENDING");
        assertThat(days.getFirst().recoverOn()).isEqualTo(day(3));
    }

    @Test
    void noQuestionWhenTheNextDayIsAlreadyStrength() {
        List<SessionVersionDto> consecutive = week(START, null, 1, 2, 4);

        List<AgendaItemDto> days = Agenda.of(consecutive, done(), day(3), day(2), day(5), Map.of(), Set.of());

        assertThat(line(days)).containsExactly("2 A MOVED>3", "3 A PENDING", "5 B PENDING");
        assertThat(days.getFirst().recoverOn()).isNull();
    }

    @Test
    void aRecoveryVanishesWhenTheSessionIsDoneAfterAllOnItsDay() {
        choices.add(choice(day(2), true, true, day(3)));
        workouts.put(day(2), List.of("A"));

        assertThat(line(agenda(day(3), day(4)))).containsExactly("2 A DONE", "4 B PENDING");
    }

    @Test
    void aRoutineDoneInAdvanceCancelsItsRecoveryAndNoneIsBornForTheNext() {
        workouts.put(day(2), List.of("A"));
        workouts.put(day(3), List.of("B"));
        choices.add(new SessionChoiceDto(new UUID(0, 3), day(4), true, true, day(5), null, null, null));

        List<AgendaItemDto> days = agenda(day(3), day(6));

        assertThat(line(days)).containsExactly("2 A DONE", "4 C SKIPPED>6", "6 C PENDING");
        assertThat(days).extracting(AgendaItemDto::recoverOn).containsOnlyNulls();
        choices.clear();
        assertThat(agenda(day(5), day(6))).extracting(AgendaItemDto::recoverOn).containsOnlyNulls();
    }

    @Test
    void aRecoveryDoneOnItsDayStaysAsDone() {
        choices.add(choice(day(2), false, true, day(3)));
        workouts.put(day(3), List.of("A"));

        assertThat(line(agenda(day(3), day(4)))).containsExactly("2 A MOVED>3", "3 A DONE", "4 B PENDING");
    }

    @Test
    void aDeletedRoutineLeavesTheRotationButStillFillsTheDayItWasDone() {
        workouts.put(day(2), List.of("A"));
        workouts.put(day(4), List.of("B"));

        List<AgendaItemDto> days = Agenda.of(program, done(), day(9), START, day(13), Map.of(), Set.of("A"));

        assertThat(line(days))
                .containsExactly("2 A DONE", "4 B DONE", "6 C MOVED>9", "9 C PENDING", "11 B PENDING", "13 C PENDING");
    }

    @Test
    void aChangeKeepsWhichRepetitionOfARoutineIsNext() {
        List<SessionVersionDto> repeated = new ArrayList<>(List.of(
                version(session(1, 1, "18:00", SessionKind.ROUTINE, "A"), START, null),
                version(session(2, 2, "18:00", SessionKind.ROUTINE, "B"), START, null),
                version(session(3, 4, "18:00", SessionKind.ROUTINE, "A"), START, null),
                version(session(4, 5, "18:00", SessionKind.ROUTINE, "C"), START, null),
                version(session(5, 6, "18:00", SessionKind.ROUTINE, "D"), day(4), null)));
        workouts.put(day(2), List.of("A"));
        workouts.put(day(3), List.of("B"));

        List<AgendaItemDto> days = Agenda.of(repeated, done(), day(4), day(4), day(7), Map.of(), Set.of());

        assertThat(line(days)).containsExactly("5 A PENDING", "6 C PENDING", "7 D PENDING");
    }

    @Test
    void whoStartsMidWeekStartsFromTheFirstRoutine() {
        List<SessionVersionDto> late = week(day(5), null, 1, 3, 5);

        List<AgendaItemDto> days = Agenda.of(late, done(), day(5), day(5), day(11), Map.of(), Set.of());

        assertThat(line(days)).containsExactly("6 A PENDING", "9 B PENDING", "11 C PENDING");
    }

    @Test
    void aRoutineDoneOutOfTurnGivesItsNextPlaceToTheOneStillWaiting() {
        List<SessionVersionDto> twice = List.of(
                version(session(2, 2, "18:00", SessionKind.ROUTINE, "A"), START, null),
                version(session(5, 5, "18:00", SessionKind.ROUTINE, "B"), START, null));
        workouts.put(day(8), List.of("B"));

        List<AgendaItemDto> days = Agenda.of(twice, done(), day(11), day(13), day(20), Map.of(), Set.of());

        // A was never done, so it stays next; B was done on the Sunday, so its turn on the 17th is A again.
        assertThat(line(days)).containsExactly("13 A PENDING", "17 A PENDING", "20 B PENDING");
    }

    @Test
    void oneMovedSessionLeavesItsDayAndKeepsTheRotation() {
        choices.add(new SessionChoiceDto(new UUID(0, 3), day(4), false, null, null, day(5), LocalTime.of(7, 0), "B"));

        List<AgendaItemDto> days = agenda(day(2), day(9));

        assertThat(line(days)).containsExactly("2 A PENDING", "5 B PENDING", "6 C PENDING", "9 A PENDING");
        assertThat(days.get(1).movedFrom()).isEqualTo(day(4));
        assertThat(days.get(1).session().time()).isEqualTo(LocalTime.of(7, 0));
        assertThat(days.get(2).movedFrom()).isNull();
    }

    @Test
    void aSessionMovedPastAnotherKeepsItsOwnRoutine() {
        // Wednesday's B to Saturday: Friday stays C.
        choices.add(move(3, day(4), day(7), "B"));

        assertThat(line(agenda(day(2), day(11))))
                .containsExactly("2 A PENDING", "6 C PENDING", "7 B PENDING", "9 A PENDING", "11 B PENDING");
    }

    @Test
    void aSessionMovedAheadKeepsItsOwnRoutine() {
        // Friday's C to Tuesday: Wednesday stays B.
        choices.add(move(5, day(6), day(3), "C"));

        assertThat(line(agenda(day(2), day(11))))
                .containsExactly("2 A PENDING", "3 C PENDING", "4 B PENDING", "9 A PENDING", "11 B PENDING");
    }

    @Test
    void aMovedSessionDoneOrMissedIsNeitherCountedTwiceNorLost() {
        choices.add(move(3, day(4), day(7), "B"));
        workouts.put(day(2), List.of("A"));
        workouts.put(day(6), List.of("C"));
        workouts.put(day(7), List.of("B"));
        assertThat(line(agenda(day(8), day(11))))
                .containsExactly("2 A DONE", "6 C DONE", "7 B DONE", "9 A PENDING", "11 B PENDING");

        workouts.remove(day(7));
        assertThat(line(agenda(day(8), day(11))))
                .containsExactly("2 A DONE", "6 C DONE", "7 B MOVED>9", "9 B PENDING", "11 A PENDING");
    }

    @Test
    void onlyItsOwnRoutineFillsASessionMovedToADayWithAnotherWorkout() {
        // Friday's C to Tuesday, where A, missed on Monday, is done first.
        choices.add(move(5, day(6), day(3), "C"));
        workouts.put(day(3), List.of("A"));

        assertThat(line(agenda(day(3), day(6)))).containsExactly("2 A MOVED>3", "3 C PENDING", "4 B PENDING");
        // Once the day is past it is missed, and takes the next turn.
        assertThat(line(agenda(day(4), day(6)))).containsExactly("2 A MOVED>3", "3 C MOVED>4", "4 C PENDING");

        workouts.put(day(3), List.of("A", "C"));
        assertThat(line(agenda(day(3), day(6)))).containsExactly("2 A MOVED>3", "3 C DONE", "4 B PENDING");
    }

    @Test
    void theOtherWorkoutOfThatDayCountsAsDoneInAdvance() {
        // Friday's C to Tuesday; B is done there instead, ahead of Wednesday.
        choices.add(move(5, day(6), day(3), "C"));
        workouts.put(day(2), List.of("A"));
        workouts.put(day(3), List.of("B"));

        assertThat(line(agenda(day(3), day(6)))).containsExactly("2 A DONE", "3 C PENDING", "4 A PENDING");
    }

    @Test
    void theMovedSessionLeavesTheSlotOfTheDayToTheOtherRoutine() {
        // Friday's C to Wednesday, earlier than B: the B done fills B's slot.
        choices.add(new SessionChoiceDto(new UUID(0, 5), day(6), false, null, null, day(4), LocalTime.of(7, 0), "C"));
        workouts.put(day(4), List.of("B"));

        assertThat(line(agenda(day(4), day(6)))).containsExactly("2 A MOVED", "4 C PENDING", "4 B DONE");
    }

    @Test
    void aMovedSessionTakesItsNextTurnWhenTheOneOfThisRoundWasAlreadyDone() {
        // C done out of turn on Monday; on Tuesday A is done and the C of the next week is moved there.
        workouts.put(day(2), List.of("C"));
        workouts.put(day(3), List.of("A"));
        choices.add(move(5, day(13), day(3), "C"));

        assertThat(line(agenda(day(3), day(13))))
                .containsExactly(
                        "2 C DONE", "3 C PENDING", "4 B PENDING", "6 A PENDING", "9 B PENDING", "11 A PENDING");
    }

    @Test
    void aMovedSessionStaysToDoWhenTheProgramChangesBeforeItsDay() {
        // Wednesday's B to Saturday, then a fourth routine is added on Thursdays.
        choices.add(move(3, day(4), day(7), "B"));
        List<SessionVersionDto> changed = new ArrayList<>(week(START, day(5), 1, 3, 5));
        changed.addAll(week(day(5), null, 1, 3, 5));
        changed.add(version(session(4, 4, "18:00", SessionKind.ROUTINE, "D"), day(5), null));

        List<AgendaItemDto> days = Agenda.of(changed, done(), day(5), START, day(11), Map.of(), Set.of());

        assertThat(line(days)).contains("7 B PENDING").doesNotContain("7 B DONE", "11 B PENDING");
    }

    private static SessionChoiceDto move(int session, LocalDate from, LocalDate to, String routine) {
        return new SessionChoiceDto(new UUID(0, session), from, false, null, null, to, LocalTime.of(18, 0), routine);
    }

    private static LocalDate day(int ofNovember) {
        return LocalDate.of(2026, 11, ofNovember);
    }

    private static SessionDto session(int id, Integer weekday, String time, SessionKind kind, String routine) {
        return new SessionDto(
                new UUID(0, id),
                weekday,
                LocalTime.parse(time),
                kind,
                routine,
                kind == SessionKind.RUN ? RunKind.EASY : null,
                null,
                null,
                null);
    }

    private static SessionVersionDto version(SessionDto session, LocalDate from, LocalDate until) {
        return new SessionVersionDto(session, from, until);
    }

    private static List<SessionVersionDto> week(LocalDate from, LocalDate until, int a, int b, int c) {
        return List.of(
                version(session(a, a, "18:00", SessionKind.ROUTINE, "A"), from, until),
                version(session(b, b, "18:00", SessionKind.ROUTINE, "B"), from, until),
                version(session(c, c, "18:00", SessionKind.ROUTINE, "C"), from, until));
    }

    private static SessionChoiceDto choice(LocalDate date, boolean skipped, Boolean recover, LocalDate on) {
        return new SessionChoiceDto(new UUID(0, 1), date, skipped, recover, on, null, null, null);
    }

    private Agenda.Done done() {
        return new Agenda.Done(workouts, Map.of(), Set.of(), choices);
    }

    private List<AgendaItemDto> agenda(LocalDate today, LocalDate to) {
        return Agenda.of(program, done(), today, START, to, Map.of(), Set.of());
    }

    /** "day routine status>movedTo". */
    private static List<String> line(List<AgendaItemDto> items) {
        return items.stream()
                .map(i -> i.date().getDayOfMonth() + " " + i.session().routineId() + " " + i.status()
                        + (i.movedTo() == null ? "" : ">" + i.movedTo().getDayOfMonth()))
                .collect(Collectors.toList());
    }
}
