package io.github.alessiopalomba.ghisa.service;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.model.GoalType;
import io.github.alessiopalomba.ghisa.model.InjuryKind;
import io.github.alessiopalomba.ghisa.model.InjuryStatus;
import io.github.alessiopalomba.ghisa.model.LinkedAction;
import io.github.alessiopalomba.ghisa.model.LinkedKind;
import io.github.alessiopalomba.ghisa.model.PlanStatus;
import io.github.alessiopalomba.ghisa.model.SessionKind;
import io.github.alessiopalomba.ghisa.model.Sex;
import io.github.alessiopalomba.ghisa.model.dto.AthleteProfileDto;
import io.github.alessiopalomba.ghisa.model.dto.DayTimesDto;
import io.github.alessiopalomba.ghisa.model.dto.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.InjuryDto;
import io.github.alessiopalomba.ghisa.model.dto.LinkedChangeDto;
import io.github.alessiopalomba.ghisa.model.dto.LinkedRequestDto;
import io.github.alessiopalomba.ghisa.model.dto.NutritionGoalDto;
import io.github.alessiopalomba.ghisa.model.dto.PlanDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.SessionDto;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** One test per dependency (ADR 0035), with invented data. */
class LinkedRulesTests {

    private static final int YEAR = 2026;

    private AthleteProfileDto profile = profile(180, 4, "palestra");
    private NutritionGoalDto goal = goal(1.55, null);
    private List<SessionDto> sessions = List.of();
    private DayTimesDto times = new DayTimesDto(LocalTime.of(7, 0), List.of());
    private InjuryDto injury;
    private PlanDto plan;
    private List<RoutineDetailsDto> routines = List.of(routine("r1", "Spinta", "bench"));
    private final List<ExerciseTemplateDto> templates =
            List.of(new ExerciseTemplateDto("bench", "Panca", "weight_reps", "chest", List.of(), null, false));

    private List<LinkedChangeDto> of(LinkedRequestDto change) {
        return LinkedRules.of(
                change,
                new LinkedRules.State(profile, goal, 80.0, sessions, times, injury, plan, routines, templates, YEAR));
    }

    private static AthleteProfileDto profile(Integer height, Integer days, String equipment) {
        return new AthleteProfileDto(null, 1990, Sex.MALE, height, 3, days, 60, equipment, null, null);
    }

    private static NutritionGoalDto goal(double factor, Integer manualKcal) {
        return new NutritionGoalDto(GoalType.MAINTAIN, factor, manualKcal, null, null, null, null);
    }

    private static LinkedRequestDto profileBefore(AthleteProfileDto before) {
        return new LinkedRequestDto(LinkedKind.PROFILE, before, null, null, null, null, null, null, null);
    }

    private static LinkedRequestDto goalBefore(NutritionGoalDto before) {
        return new LinkedRequestDto(LinkedKind.NUTRITION_GOAL, null, before, null, null, null, null, null, null);
    }

    private static LinkedRequestDto programBefore(List<SessionDto> before) {
        return new LinkedRequestDto(LinkedKind.SCHEDULE, null, null, before, null, null, null, null, null);
    }

    private static LinkedRequestDto wakeBefore(LocalTime before) {
        return new LinkedRequestDto(
                LinkedKind.DAY_TIMES, null, null, null, new DayTimesDto(before, List.of()), null, null, null, null);
    }

    private static LinkedRequestDto injuryBefore(InjuryStatus status, List<String> muscles) {
        return new LinkedRequestDto(LinkedKind.INJURY, null, null, null, null, "x", status, muscles, null);
    }

    private static SessionDto session(Integer weekday, String time, SessionKind kind, String routine) {
        return new SessionDto(UUID.randomUUID(), weekday, LocalTime.parse(time), kind, routine, null, null, null, null);
    }

    private static List<SessionDto> strength(int days) {
        List<SessionDto> list = new ArrayList<>();
        for (int day = 1; day <= days; day++) {
            list.add(session(day, "18:00", SessionKind.ROUTINE, "r1"));
        }
        return list;
    }

    private static RoutineDetailsDto routine(String id, String title, String template) {
        return new RoutineDetailsDto(
                id, title, null, List.of(new RoutineExerciseDto(0, template, title, null, null, 3)));
    }

    private static PlanDto plan(int days) {
        return new PlanDto(
                UUID.randomUUID(),
                "Piano",
                null,
                days,
                LocalDate.of(2026, 1, 1),
                LocalDate.of(2026, 3, 1),
                PlanStatus.ACTIVE,
                List.of());
    }

    private static InjuryDto injury(InjuryStatus status) {
        return new InjuryDto(
                UUID.randomUUID(),
                "spalla",
                InjuryKind.values()[0],
                null,
                null,
                status,
                List.of("chest"),
                LocalDate.of(2026, 1, 1),
                null,
                null,
                null,
                null,
                null,
                null);
    }

    private static List<String> ids(List<LinkedChangeDto> items) {
        return items.stream().map(LinkedChangeDto::id).toList();
    }

    @Test
    void computedTargetsAreOnlySaidAndNothingElseWithoutAChange() {
        assertThat(of(profileBefore(profile))).isEmpty();

        List<LinkedChangeDto> items = of(profileBefore(profile(170, 4, "palestra")));

        assertThat(items).extracting(LinkedChangeDto::action).containsExactly(LinkedAction.INFO);
        assertThat(items.getFirst().from()).isNotEqualTo(items.getFirst().to());
    }

    @Test
    void aValueWrittenByHandIsOfferedTheComputedOne() {
        goal = goal(1.55, 3500);

        List<LinkedChangeDto> items = of(profileBefore(profile(170, 4, "palestra")));

        assertThat(ids(items)).containsExactly("manual:kcal");
        assertThat(items.getFirst().from()).isEqualTo("3500 kcal");
        assertThat(items.getFirst().to()).endsWith(" kcal").isNotEqualTo("3500 kcal");
    }

    @Test
    void aValueWrittenTogetherWithTheGoalIsLeftAlone() {
        goal = goal(1.55, 3000);

        assertThat(of(goalBefore(goal(1.2, null)))).isEmpty();
        assertThat(ids(of(goalBefore(goal(1.2, 3000))))).containsExactly("manual:kcal");
    }

    @Test
    void newAvailableDaysAreOfferedToThePlan() {
        plan = plan(3);
        routines = List.of();

        List<LinkedChangeDto> items = of(profileBefore(profile(180, 3, "palestra")));

        assertThat(ids(items)).containsExactly("plan-days", "profile");
        assertThat(items.getFirst().to()).isEqualTo("4 allenamenti");
        assertThat(items.getLast().page()).isEqualTo("PLAN");
    }

    @Test
    void theWeeklyGoalNeverPassesWhatAPlanHolds() {
        plan = plan(3);
        routines = List.of();

        assertThat(of(profileBefore(profile(180, 2, "palestra"))).getFirst().to())
                .isEqualTo("4 allenamenti");
        profile = profile(180, 7, "palestra");
        assertThat(of(profileBefore(profile(180, 2, "palestra"))).getFirst().to())
                .isEqualTo("6 allenamenti");
        plan = plan(6);
        assertThat(ids(of(profileBefore(profile(180, 2, "palestra"))))).doesNotContain("plan-days");
    }

    @Test
    void newEquipmentAsksTheCoachForTheRoutines() {
        List<LinkedChangeDto> items = of(profileBefore(profile(180, 4, "solo manubri")));

        assertThat(items).extracting(LinkedChangeDto::action).containsExactly(LinkedAction.COACH);
        assertThat(items.getFirst().page()).isEqualTo("PROGRAM");
        assertThat(items.getFirst().request()).contains("attrezzatura: palestra");
    }

    @Test
    void trainingDaysMoveTheWeeklyGoalTheProfileAndTheCalories() {
        plan = plan(2);
        profile = profile(180, 2, null);
        goal = goal(1.375, null);
        sessions = strength(5);

        List<LinkedChangeDto> items = of(programBefore(strength(2)));

        assertThat(ids(items)).containsExactly("plan-days", "profile-days", "activity");
        assertThat(items.getLast().from()).isEqualTo("Poco attivo");
        assertThat(items.getLast().to()).isEqualTo("Attivo");
        assertThat(items.getLast().why()).contains("Le calorie passano da");
    }

    @Test
    void theSameDaysOrAnOwnActivityNumberChangeNothing() {
        goal = goal(1.9, null);
        profile = profile(180, null, null);
        sessions = strength(5);
        assertThat(of(programBefore(strength(2)))).isEmpty();

        goal = goal(1.375, null);
        assertThat(of(programBefore(strength(5)))).isEmpty();

        // Three days fit both choices.
        sessions = strength(3);
        assertThat(of(programBefore(strength(2)))).isEmpty();
    }

    @Test
    void anEveryDayRunCountsSevenAndAnEmptiedProgramProposesNothing() {
        profile = profile(180, null, null);
        goal = goal(1.55, null);
        sessions = List.of(session(null, "07:00", SessionKind.RUN, null));
        assertThat(of(programBefore(List.of())).getFirst().to()).isEqualTo("Molto attivo");

        sessions = List.of();
        assertThat(of(programBefore(strength(4)))).isEmpty();
    }

    @Test
    void theMorningMovesWithTheWakeUpTime() {
        SessionDto morning = session(null, "07:15", SessionKind.MORNING, null);
        SessionDto evening = session(1, "21:00", SessionKind.MORNING, null);
        sessions = List.of(morning, evening);
        times = new DayTimesDto(LocalTime.of(6, 0), List.of());

        List<LinkedChangeDto> items = of(wakeBefore(LocalTime.of(7, 0)));

        assertThat(ids(items)).containsExactly("morning:" + morning.id());
        assertThat(items.getFirst().to()).isEqualTo("06:15");
        assertThat(of(wakeBefore(LocalTime.of(6, 0)))).isEmpty();
    }

    @Test
    void aFirstWakeUpTimeOnlyMovesWhatWouldStartBeforeIt() {
        sessions = List.of(session(null, "06:00", SessionKind.MORNING, null));

        assertThat(of(wakeBefore(null)).getFirst().to()).isEqualTo("07:00");
    }

    @Test
    void aNewInjuryNamesTheRoutinesThatLoadItAndAskingAgainSaysNothing() {
        injury = injury(InjuryStatus.ACTIVE);
        routines = List.of(routine("r1", "Spinta", "bench"), routine("r2", "Gambe", "squat"));

        List<LinkedChangeDto> items = of(injuryBefore(null, null));

        assertThat(items.getFirst().page()).isEqualTo("ROUTINE");
        assertThat(items.getFirst().why()).contains("«Spinta»").doesNotContain("Gambe");
        assertThat(of(injuryBefore(InjuryStatus.ACTIVE, List.of("chest")))).isEmpty();
    }

    @Test
    void aResolvedInjuryOffersToBringTheWorkBack() {
        injury = injury(InjuryStatus.RESOLVED);

        assertThat(of(injuryBefore(InjuryStatus.RECOVERING, List.of("chest")))
                        .getFirst()
                        .request())
                .contains("è risolto");
    }

    @Test
    void aDeletedRoutineIsOfferedToLeaveTheProgram() {
        SessionDto gone = session(2, "18:00", SessionKind.ROUTINE, "old");
        sessions = List.of(gone, session(3, "18:00", SessionKind.ROUTINE, "r1"));
        LinkedRequestDto change =
                new LinkedRequestDto(LinkedKind.ROUTINE_DELETED, null, null, null, null, null, null, null, "old");

        assertThat(ids(of(change))).containsExactly("gone:" + gone.id());

        // Still there: nothing to say.
        routines = List.of(routine("old", "Vecchia", "bench"));
        assertThat(of(change)).isEmpty();
    }
}
