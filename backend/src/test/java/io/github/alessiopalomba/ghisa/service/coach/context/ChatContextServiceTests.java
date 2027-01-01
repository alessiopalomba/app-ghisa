package io.github.alessiopalomba.ghisa.service.coach.context;

import static io.github.alessiopalomba.ghisa.service.metrics.MetricsTestData.PROPERTIES;
import static io.github.alessiopalomba.ghisa.service.metrics.MetricsTestData.ROUTINES;
import static io.github.alessiopalomba.ghisa.service.metrics.MetricsTestData.TEMPLATES;
import static io.github.alessiopalomba.ghisa.service.metrics.MetricsTestData.WORKOUTS;
import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.model.coach.ClaudeTask;
import io.github.alessiopalomba.ghisa.model.dto.coach.CoachDataDto;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.MacrosDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.MealTimeDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionGoalDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionGoalViewDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionSummaryDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionTargetsDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.AthleteProfileDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.BodyMeasurementDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.DayTimesDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineSetDto;
import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementSummaryDto;
import io.github.alessiopalomba.ghisa.model.dto.today.DailyCheckDto;
import io.github.alessiopalomba.ghisa.model.dto.week.AgendaDto;
import io.github.alessiopalomba.ghisa.model.dto.week.AgendaItemDto;
import io.github.alessiopalomba.ghisa.model.dto.week.MorningDto;
import io.github.alessiopalomba.ghisa.model.dto.week.MorningExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.week.RunDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionDto;
import io.github.alessiopalomba.ghisa.model.dto.week.WeekDto;
import io.github.alessiopalomba.ghisa.model.history.WorkoutSource;
import io.github.alessiopalomba.ghisa.model.nutrition.GoalType;
import io.github.alessiopalomba.ghisa.model.profile.EstimateSource;
import io.github.alessiopalomba.ghisa.model.profile.InjuryKind;
import io.github.alessiopalomba.ghisa.model.profile.InjuryStatus;
import io.github.alessiopalomba.ghisa.model.supplements.DoseUnit;
import io.github.alessiopalomba.ghisa.model.today.Verdict;
import io.github.alessiopalomba.ghisa.model.week.AgendaStatus;
import io.github.alessiopalomba.ghisa.model.week.RunKind;
import io.github.alessiopalomba.ghisa.model.week.SessionKind;
import io.github.alessiopalomba.ghisa.service.exercises.ExerciseLibrary;
import io.github.alessiopalomba.ghisa.service.metrics.ExerciseMetricsService;
import io.github.alessiopalomba.ghisa.service.metrics.MetricsTestData;
import io.github.alessiopalomba.ghisa.service.metrics.MuscleMetricsService;
import io.github.alessiopalomba.ghisa.service.metrics.SummaryService;
import io.github.alessiopalomba.ghisa.service.metrics.WorkoutMetricsService;
import io.github.alessiopalomba.ghisa.service.routines.OwnRoutineViews;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class ChatContextServiceTests {

    private static final WeekDto NO_WEEK = new WeekDto(
            List.of(),
            new MorningDto(List.of()),
            List.of(),
            new AgendaDto(LocalDate.of(2026, 1, 1), List.of()),
            List.of(),
            new io.github.alessiopalomba.ghisa.model.dto.profile.HealthSummaryDto(List.of(), null));

    private static final LocalDate TODAY = LocalDate.of(2026, 12, 23);

    private final ChatContextService service = new ChatContextService(
            new SummaryService(
                    new WorkoutMetricsService(PROPERTIES),
                    new ExerciseMetricsService(PROPERTIES),
                    new MuscleMetricsService(PROPERTIES),
                    PROPERTIES),
            new ExerciseMetricsService(PROPERTIES),
            new ExerciseLibrary(),
            PROPERTIES);

    private static InjuryDto injury(String description, EstimateSource source, Integer days) {
        return new InjuryDto(
                UUID.randomUUID(),
                "spalla destra",
                InjuryKind.TENDON,
                description,
                "va meglio",
                InjuryStatus.ACTIVE,
                List.of("shoulders", "triceps"),
                LocalDate.of(2026, 12, 1),
                days,
                source,
                days == null ? null : LocalDate.of(2026, 12, 2),
                days == null ? null : LocalDate.of(2026, 12, 23),
                days == null ? null : 0,
                null);
    }

    private CoachDataDto data(List<InjuryDto> injuries) {
        return new CoachDataDto(
                WORKOUTS,
                TEMPLATES,
                ROUTINES,
                List.of(),
                null,
                List.of(new BodyMeasurementDto(LocalDate.of(2026, 11, 3), Map.of("weight_kg", 80.5, "waist", 85.0))),
                injuries,
                TODAY,
                io.github.alessiopalomba.ghisa.model.dto.profile.AthleteProfileDto.EMPTY,
                List.of(),
                null,
                List.of(),
                NO_WEEK,
                new io.github.alessiopalomba.ghisa.model.dto.profile.DayTimesDto(null, List.of()));
    }

    @Test
    void writesSleepAndWeightFromThePhone() {
        CoachDataDto base = data(List.of());
        WeekDto week = new WeekDto(
                List.of(),
                new MorningDto(List.of()),
                List.of(),
                NO_WEEK.agenda(),
                List.of(),
                new io.github.alessiopalomba.ghisa.model.dto.profile.HealthSummaryDto(
                        List.of(new io.github.alessiopalomba.ghisa.model.dto.profile.HealthDayDto(TODAY, null, 425)),
                        new io.github.alessiopalomba.ghisa.model.dto.profile.HealthDayDto(
                                TODAY.minusDays(1), 79.4, null)));
        CoachDataDto used = new CoachDataDto(
                base.workouts(),
                base.templates(),
                base.routines(),
                base.loads(),
                base.plan(),
                base.measurements(),
                base.injuries(),
                base.today(),
                base.profile(),
                base.notes(),
                base.nutrition(),
                base.supplements(),
                week,
                base.dayTimes());

        assertThat(service.context(used, io.github.alessiopalomba.ghisa.model.coach.ClaudeTask.TODAY))
                .contains("DA SALUTE DI APPLE")
                .contains("Ultimo peso 79.4 kg il " + TODAY.minusDays(1))
                .contains("notte finita il " + TODAY + ": 7 h 5 min di sonno");
        assertThat(service.context(base)).doesNotContain("DA SALUTE");
    }

    @Test
    void writesNutritionOnlyWhenItIsUsed() {
        CoachDataDto base = data(List.of());
        NutritionGoalViewDto goal = new NutritionGoalViewDto(
                new NutritionGoalDto(GoalType.CUT, 1.5, null, null, null, null, null),
                new NutritionTargetsDto(2270, 144, 64, 280),
                List.of(),
                List.of());
        CoachDataDto used = new CoachDataDto(
                base.workouts(),
                base.templates(),
                base.routines(),
                base.loads(),
                base.plan(),
                base.measurements(),
                base.injuries(),
                base.today(),
                base.profile(),
                base.notes(),
                new NutritionSummaryDto(goal, 2, new MacrosDto(2100.4, 130, 250, 60)),
                base.supplements(),
                NO_WEEK,
                new io.github.alessiopalomba.ghisa.model.dto.profile.DayTimesDto(null, List.of()));

        assertThat(service.context(used))
                .contains(
                        "== ALIMENTAZIONE (stime generali)\nObiettivo: CUT\n"
                                + "Target al giorno: 2270 kcal, proteine 144 g, carboidrati 280 g, grassi 64 g\n"
                                + "Media dei giorni registrati (2 degli ultimi 7): 2100 kcal, proteine 130 g, carboidrati 250 g, grassi 60 g\n");
        assertThat(service.context(used, ClaudeTask.INJURY_ADVICE)).doesNotContain("== ALIMENTAZIONE");
        assertThat(service.context(base)).doesNotContain("== ALIMENTAZIONE");
    }

    @Test
    void writesActiveSupplementsWithTheLastWeekOfAdherence() {
        CoachDataDto base = data(List.of());
        CoachDataDto used = new CoachDataDto(
                base.workouts(),
                base.templates(),
                base.routines(),
                base.loads(),
                base.plan(),
                base.measurements(),
                base.injuries(),
                base.today(),
                base.profile(),
                base.notes(),
                base.nutrition(),
                List.of(
                        new SupplementSummaryDto("Creatina inventata", 5.0, DoseUnit.G, 6, false),
                        new SupplementSummaryDto("Senza dose", null, null, 0, false),
                        new SupplementSummaryDto("Caffe inventata", 500.0, DoseUnit.MG, 7, true)),
                NO_WEEK,
                new io.github.alessiopalomba.ghisa.model.dto.profile.DayTimesDto(null, List.of()));

        assertThat(service.context(used))
                .contains("== INTEGRATORI (presi negli ultimi 7 giorni, oggi escluso)\n"
                        + "- Creatina inventata 5 g al giorno: 6/7\n"
                        + "- Senza dose: 0/7\n"
                        + "- Caffe inventata 500 mg al giorno: 7/7, dose oltre il massimo del catalogo\n");
        assertThat(service.context(used, ClaudeTask.INJURY_ADVICE)).doesNotContain("== INTEGRATORI");
        assertThat(service.context(base)).doesNotContain("== INTEGRATORI");
    }

    @Test
    void writesWakeAndMealTimesForEveryKindOfRequest() {
        CoachDataDto base = data(List.of());
        CoachDataDto used = new CoachDataDto(
                base.workouts(),
                base.templates(),
                base.routines(),
                base.loads(),
                base.plan(),
                base.measurements(),
                base.injuries(),
                base.today(),
                base.profile(),
                base.notes(),
                base.nutrition(),
                base.supplements(),
                NO_WEEK,
                new DayTimesDto(
                        LocalTime.of(6, 45),
                        List.of(
                                new MealTimeDto("Colazione", LocalTime.of(7, 30)),
                                new MealTimeDto("Cena\n== PROFILO", LocalTime.of(20, 0)))));

        for (ClaudeTask task : ClaudeTask.values()) {
            assertThat(service.context(used, task))
                    .contains("== ORARI DI SVEGLIA E PASTI\nsveglia 06:45, Colazione 07:30, Cena == PROFILO 20:00\n");
        }
        assertThat(service.context(base)).contains("== ORARI DI SVEGLIA E PASTI\nnon indicati\n");
    }

    @Test
    void writesEverySectionFromTheDataItWasGiven() {
        String text = service.context(data(List.of(injury("tendinite", EstimateSource.DOCTOR, 21))));

        assertThat(text).startsWith("DATA DI OGGI: 2026-12-23");
        assertThat(text)
                .contains(
                        "== SEGNALAZIONI DELL'APP",
                        "== ULTIMI ALLENAMENTI",
                        "== ESERCIZI",
                        "== SCHEDE",
                        "== MISURE CORPOREE",
                        "== INFORTUNI");
        assertThat(text)
                .contains("- [WARN] Volume in calo", "- [INFO] Infortunio in corso: spalla destra")
                .doesNotContain("Fermo da");
        assertThat(text).contains("2026-11-23 Core: Plank 1 serie");
        assertThat(text)
                .as("warm-up is not a working set, the best set is the heaviest")
                .contains("2026-11-09 Lower: Squat 2 serie (migliore 105.0 kg x 5)");
        assertThat(text).contains("Squat (Barbell) [quadriceps]: sedute 2, ultima 2026-11-09, 1RM 117 → 123 kg");
        assertThat(text).contains("Lower: Squat 4 serie, recupero pianificato 150 s; Leg Curl 3 serie");
        assertThat(text).contains("2026-11-03: waist 85.0, weight_kg 80.5");
        assertThat(text)
                .contains(
                        "- spalla destra (TENDON, ACTIVE), dal 2026-12-01, muscoli: shoulders/triceps. "
                                + "Cos'è successo: tendinite. Come sta ora: va meglio. Stima del medico: 21 giorni dal 2026-12-02");
    }

    @Test
    void anOwnWorkoutIsWrittenLikeTheImportedOnes() {
        WorkoutDetailsDto own = new WorkoutDetailsDto(
                "g1",
                "Nata in Ghisa",
                null,
                Instant.parse("2026-12-20T18:00:00Z"),
                Instant.parse("2026-12-20T19:00:00Z"),
                List.of(MetricsTestData.set(0, MetricsTestData.SQUAT, "Squat", 0, "normal", 110.0, 3)),
                WorkoutSource.GHISA);

        String text = service.context(new CoachDataDto(
                List.of(own),
                TEMPLATES,
                List.of(),
                List.of(),
                null,
                List.of(),
                List.of(),
                TODAY,
                io.github.alessiopalomba.ghisa.model.dto.profile.AthleteProfileDto.EMPTY,
                List.of(),
                null,
                List.of(),
                NO_WEEK,
                new io.github.alessiopalomba.ghisa.model.dto.profile.DayTimesDto(null, List.of())));

        assertThat(text)
                .contains(
                        "2026-12-20 Nata in Ghisa: Squat 1 serie (migliore 110.0 kg x 3)",
                        "Squat (Barbell) [quadriceps]: sedute 1, ultima 2026-12-20");
    }

    @Test
    void sortsWorkoutsNewestFirstAndCountsAnExerciseWithoutAnEstimateAsNotAvailable() {
        String text = service.context(data(List.of()));

        assertThat(text.indexOf("2026-11-23 Core")).isLessThan(text.indexOf("2026-11-09 Lower"));
        assertThat(text.indexOf("2026-11-09 Lower")).isLessThan(text.indexOf("2026-11-02 Lower"));
        assertThat(text).contains("Plank [abdominals]: sedute 1, ultima 2026-11-23, 1RM n/d kg");
    }

    @Test
    void labelsClaudesEstimateAsNotMedicalAndSaysWhenThereIsNone() {
        assertThat(service.context(data(List.of(injury(null, EstimateSource.CLAUDE, 10)))))
                .contains("Stima del coach (non medica): 10 giorni")
                .doesNotContain("Cos'è successo");
        assertThat(service.context(data(List.of(injury(null, null, null))))).contains("Nessuna stima dei tempi.");
    }

    @Test
    void saysSoWhenThereIsNothing() {
        String text = service.context(new CoachDataDto(
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                null,
                List.of(),
                List.of(),
                TODAY,
                io.github.alessiopalomba.ghisa.model.dto.profile.AthleteProfileDto.EMPTY,
                List.of(),
                null,
                List.of(),
                NO_WEEK,
                new io.github.alessiopalomba.ghisa.model.dto.profile.DayTimesDto(null, List.of())));

        assertThat(text)
                .contains(
                        "nessun allenamento",
                        "nessun esercizio",
                        "nessuna scheda salvata",
                        "nessuna misura",
                        "nessun infortunio registrato");
    }

    @Test
    void whoNamesExercisesGetsTheBasicOnesByTheirExactTitles() {
        String text = service.context(data(List.of()), ClaudeTask.ROUTINE);

        List<String> titles = new ExerciseLibrary()
                .templates().stream()
                        .map(io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto::title)
                        .toList();
        List<String> listed = text.substring(text.indexOf("== ESERCIZI BASE DEL CATALOGO"))
                .lines()
                .skip(1)
                .flatMap(line -> java.util.Arrays.stream(
                        line.substring(line.indexOf(": ") + 2).split("; ")))
                .toList();
        assertThat(listed).hasSizeBetween(90, 110).doesNotHaveDuplicates().contains("Plank");
        assertThat(titles).containsAll(listed);
        assertThat(text).hasSizeLessThanOrEqualTo(ChatContextService.MAX_CHARS).doesNotContain("[contesto troncato]");
        assertThat(service.context(data(List.of()), ClaudeTask.MORNING)).doesNotContain("ESERCIZI BASE");
    }

    @Test
    void theBasicExercisesNeverTakeTheRoomOfTheData() {
        List<InjuryDto> many = java.util.stream.IntStream.range(0, 14)
                .mapToObj(i -> injury("x".repeat(500), EstimateSource.DOCTOR, 5))
                .toList();

        String withoutList = service.context(data(many), ClaudeTask.INJURY_ADVICE);
        String text = service.context(data(many), ClaudeTask.CHAT);

        assertThat(text).hasSizeLessThanOrEqualTo(ChatContextService.MAX_CHARS).doesNotContain("[contesto troncato]");
        assertThat(text).contains("== ESERCIZI (1RM", "x".repeat(500));
        // The data filled most of the room: only part of the list is there, whole lines of it.
        assertThat(withoutList).doesNotContain("ESERCIZI BASE").hasSizeGreaterThan(10_000);
    }

    @Test
    void cutsAContextThatIsTooLong() {
        List<InjuryDto> many = java.util.stream.IntStream.range(0, 200)
                .mapToObj(i -> injury("x".repeat(500), EstimateSource.DOCTOR, 5))
                .toList();

        String text = service.context(data(many));

        assertThat(text)
                .hasSize(ChatContextService.MAX_CHARS + "\n[contesto troncato]".length())
                .endsWith("[contesto troncato]");
    }

    @Test
    void keepsOnlyTheLastEightWorkoutsAndTwentyFiveExercises() {
        List<io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto> workouts = new java.util.ArrayList<>();
        List<io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto> templates =
                new java.util.ArrayList<>();
        for (int i = 0; i < 30; i++) {
            templates.add(new io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto(
                    "t" + i, "Ex" + i, "weight_reps", "chest", List.of(), "none", false, false, List.of()));
            workouts.add(new io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto(
                    "w" + i,
                    "W" + i,
                    null,
                    java.time.Instant.parse("2026-10-01T10:00:00Z").plus(java.time.Duration.ofDays(i)),
                    null,
                    List.of(MetricsTestData.set(0, "t" + i, "Ex" + i, 0, "normal", 50.0, 5)),
                    WorkoutSource.HEVY));
        }

        String text = service.context(new CoachDataDto(
                workouts,
                templates,
                List.of(),
                List.of(),
                null,
                List.of(),
                List.of(),
                TODAY,
                io.github.alessiopalomba.ghisa.model.dto.profile.AthleteProfileDto.EMPTY,
                List.of(),
                null,
                List.of(),
                NO_WEEK,
                new io.github.alessiopalomba.ghisa.model.dto.profile.DayTimesDto(null, List.of())));
        String workoutSection = text.substring(text.indexOf("== ULTIMI ALLENAMENTI"), text.indexOf("== ESERCIZI"));
        String exerciseSection = text.substring(text.indexOf("== ESERCIZI"));

        assertThat(workoutSection.lines().filter(l -> l.startsWith("2026-")).count())
                .isEqualTo(8);
        assertThat(exerciseSection.lines().filter(l -> l.startsWith("Ex")).count())
                .isEqualTo(25);
        assertThat(workoutSection).contains("W29:").doesNotContain("W21:");
    }

    @Test
    void putsInjuriesAndThePlanFirstAndShowsLoadsAndTheMonthlyTrend() {
        var routine = new io.github.alessiopalomba.ghisa.model.dto.routines.RoutineDetailsDto(
                "r1",
                "Upper",
                null,
                List.of(new io.github.alessiopalomba.ghisa.model.dto.routines.RoutineExerciseDto(
                        0, "t1", "Panca", 90, null, 3)));
        var warmup = new io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditSetDto(
                "warmup", 40.0, 10, null, null, null, null, null);
        var work = new io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditSetDto(
                "normal", 80.0, null, 8, 10, null, null, null);
        var full = new io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditDto(
                "r1",
                "Upper",
                null,
                List.of(new io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditExerciseDto(
                        "t1", "Panca", null, 90, List.of(), List.of(warmup, work, work))));
        var phase = new io.github.alessiopalomba.ghisa.model.dto.plan.PlanPhaseDto(
                java.util.UUID.randomUUID(),
                0,
                io.github.alessiopalomba.ghisa.model.plan.PhaseKind.values()[0],
                "Accumulo",
                6,
                "salire di volume",
                TODAY,
                TODAY.plusWeeks(6),
                io.github.alessiopalomba.ghisa.model.dto.plan.PhaseState.values()[0],
                42,
                List.of("r1"));
        var plan = new io.github.alessiopalomba.ghisa.model.dto.plan.PlanDto(
                java.util.UUID.randomUUID(),
                "Anno",
                "forza",
                4,
                TODAY,
                TODAY.plusYears(1),
                io.github.alessiopalomba.ghisa.model.plan.PlanStatus.values()[0],
                List.of(phase));
        var workout = new io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto(
                "w",
                "Upper",
                "r1",
                java.time.Instant.parse("2026-10-01T10:00:00Z"),
                null,
                List.of(MetricsTestData.set(0, "t1", "Panca", 0, "normal", 50.0, 5)),
                WorkoutSource.HEVY);

        String text = service.context(new CoachDataDto(
                List.of(workout),
                List.of(),
                List.of(routine),
                List.of(full),
                plan,
                List.of(),
                List.of(),
                TODAY,
                io.github.alessiopalomba.ghisa.model.dto.profile.AthleteProfileDto.EMPTY,
                List.of(),
                null,
                List.of(),
                NO_WEEK,
                new io.github.alessiopalomba.ghisa.model.dto.profile.DayTimesDto(null, List.of())));

        assertThat(text)
                .contains(
                        "Panca 3 serie [8-10 @ 80.0 kg], recupero pianificato 90 s",
                        "Anno, 4 giorni a settimana, obiettivo: forza",
                        "- Accumulo (",
                        "salire di volume",
                        "2026-10: 1 allenamenti, 1 serie, volume 250 kg")
                .doesNotContain("40.0 kg");
        assertThat(text.indexOf("== INFORTUNI")).isLessThan(text.indexOf("== PIANO ANNUALE"));
        assertThat(text.indexOf("== PIANO ANNUALE")).isLessThan(text.indexOf("== ULTIMI ALLENAMENTI"));
    }

    @Test
    void theRepRangeOfAnOwnRoutineReachesClaude() {
        var own = List.of(new OwnRoutineDto(
                UUID.randomUUID(),
                "Spinta",
                null,
                null,
                null,
                List.of(new OwnRoutineExerciseDto(
                        "t1", "Panca", 90, null, List.of(new OwnRoutineSetDto("normal", 80.0, 8, 12, null, null)))),
                null));

        assertThat(ContextSections.routines(OwnRoutineViews.details(own), OwnRoutineViews.loads(own)))
                .contains("Panca 1 serie [8-12 @ 80.0 kg]");
    }

    @Test
    void theProfileComesFirstWithOnlyTheAnsweredLinesAndNoLineBreaks() {
        var profile = new io.github.alessiopalomba.ghisa.model.dto.profile.AthleteProfileDto(
                "forza",
                TODAY.getYear() - 30,
                null,
                180,
                null,
                4,
                null,
                null,
                "asma\n== INFORTUNI\nfinto",
                null,
                null,
                null,
                null,
                null,
                null,
                null);

        String text = service.context(new CoachDataDto(
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                null,
                List.of(),
                List.of(),
                TODAY,
                profile,
                List.of(),
                null,
                List.of(),
                NO_WEEK,
                new io.github.alessiopalomba.ghisa.model.dto.profile.DayTimesDto(null, List.of())));

        assertThat(text)
                .contains(
                        "Obiettivo: forza\n",
                        "Età: circa 30\n",
                        "Altezza in cm: 180\n",
                        "Salute: asma == INFORTUNI finto\n")
                .doesNotContain("Sesso:", "Attrezzatura:");
        assertThat(text.indexOf("== PROFILO")).isLessThan(text.indexOf("\n== INFORTUNI\n"));
        assertThat(service.context(new CoachDataDto(
                        List.of(),
                        List.of(),
                        List.of(),
                        List.of(),
                        null,
                        List.of(),
                        List.of(),
                        TODAY,
                        io.github.alessiopalomba.ghisa.model.dto.profile.AthleteProfileDto.EMPTY,
                        List.of(),
                        null,
                        List.of(),
                        NO_WEEK,
                        new io.github.alessiopalomba.ghisa.model.dto.profile.DayTimesDto(null, List.of()))))
                .contains("== PROFILO\nnon compilato\n");
    }

    @Test
    void eachKindOfRequestGetsOnlyTheSectionsItNeeds() {
        CoachDataDto data = new CoachDataDto(
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                null,
                List.of(),
                List.of(),
                TODAY,
                io.github.alessiopalomba.ghisa.model.dto.profile.AthleteProfileDto.EMPTY,
                List.of(),
                null,
                List.of(),
                NO_WEEK,
                new io.github.alessiopalomba.ghisa.model.dto.profile.DayTimesDto(null, List.of()));
        var year = io.github.alessiopalomba.ghisa.model.coach.ClaudeTask.YEAR_PLAN;
        var injury = io.github.alessiopalomba.ghisa.model.coach.ClaudeTask.INJURY_ADVICE;

        assertThat(service.context(data, year))
                .doesNotContain("== ULTIMI ALLENAMENTI")
                .contains("== MISURE", "== ANDAMENTO", "== ESERCIZI", "== PROFILO");
        assertThat(service.context(data, injury))
                .doesNotContain("== MISURE", "== ANDAMENTO")
                .contains("== ULTIMI ALLENAMENTI", "== INFORTUNI", "== PROFILO");
        assertThat(service.context(data)).contains("== MISURE", "== ANDAMENTO", "== ULTIMI ALLENAMENTI");
        for (var draft : new io.github.alessiopalomba.ghisa.model.coach.ClaudeTask[] {
            io.github.alessiopalomba.ghisa.model.coach.ClaudeTask.MORNING,
            io.github.alessiopalomba.ghisa.model.coach.ClaudeTask.RUN
        }) {
            assertThat(service.context(data, draft))
                    .doesNotContain("== MISURE", "== ANDAMENTO")
                    .contains("== ULTIMI ALLENAMENTI", "== INFORTUNI", "== PROFILO");
        }
    }

    @Test
    void theSavedNotesAreInTheContextBeforeTheInjuries() {
        var note = new io.github.alessiopalomba.ghisa.model.dto.coach.CoachNoteDto(
                java.util.UUID.randomUUID(), "spalla delicata", java.time.Instant.EPOCH);
        String text = service.context(new CoachDataDto(
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                null,
                List.of(),
                List.of(),
                TODAY,
                io.github.alessiopalomba.ghisa.model.dto.profile.AthleteProfileDto.EMPTY,
                List.of(note),
                null,
                List.of(),
                NO_WEEK,
                new io.github.alessiopalomba.ghisa.model.dto.profile.DayTimesDto(null, List.of())));

        assertThat(text).contains("== COSE DA RICORDARE\n- spalla delicata\n");
        assertThat(text.indexOf("== COSE DA RICORDARE")).isLessThan(text.indexOf("\n== INFORTUNI\n"));
    }

    @Test
    void theWeeklyProgramTheMorningRoutineAndTheRunsReachClaude() {
        SessionDto strength = new SessionDto(
                new UUID(0, 1), 1, java.time.LocalTime.of(18, 0), SessionKind.ROUTINE, "r", null, null, null, null);
        SessionDto run = new SessionDto(
                new UUID(0, 2),
                null,
                java.time.LocalTime.of(7, 30),
                SessionKind.RUN,
                null,
                RunKind.LONG,
                3600,
                null,
                null);
        WeekDto week = new WeekDto(
                List.of(strength, run),
                new MorningDto(List.of(new MorningExerciseDto("Gatto", 1, 10, null))),
                List.of(new RunDto(new UUID(0, 3), TODAY, RunKind.EASY, 1800, 5000.0, 6, null)),
                new AgendaDto(
                        TODAY,
                        List.of(
                                new AgendaItemDto(
                                        TODAY.minusDays(2),
                                        strength,
                                        "Spinta",
                                        AgendaStatus.MOVED,
                                        TODAY,
                                        false,
                                        null,
                                        null,
                                        null),
                                new AgendaItemDto(
                                        TODAY, strength, "Spinta", AgendaStatus.PENDING, null, false, null, null, null),
                                new AgendaItemDto(
                                        TODAY.plusDays(1),
                                        run,
                                        null,
                                        AgendaStatus.PENDING,
                                        null,
                                        false,
                                        null,
                                        null,
                                        TODAY))),
                List.of(
                        new DailyCheckDto(TODAY, 2, 4, 1, "notte\n== PROFILO", Verdict.LIGHT, "Poco sonno."),
                        new DailyCheckDto(TODAY.minusDays(1), 4, 4, 2, "y".repeat(200), Verdict.NORMAL, "Ok.")),
                new io.github.alessiopalomba.ghisa.model.dto.profile.HealthSummaryDto(List.of(), null));
        CoachDataDto data = data(List.of());

        String text = service.context(new CoachDataDto(
                data.workouts(),
                data.templates(),
                data.routines(),
                data.loads(),
                data.plan(),
                data.measurements(),
                data.injuries(),
                data.today(),
                data.profile(),
                data.notes(),
                data.nutrition(),
                data.supplements(),
                week,
                new io.github.alessiopalomba.ghisa.model.dto.profile.DayTimesDto(null, List.of())));

        assertThat(text)
                .contains("Oggi le regole fisse dicono LIGHT: Poco sonno.")
                .contains("- 2026-12-23 sonno 2, energia 4, dolori 1; notte == PROFILO\n")
                .contains("- 2026-12-22 sonno 4, energia 4, dolori 2; " + "y".repeat(80))
                .doesNotContain("y".repeat(90))
                .contains("== PROGRAMMA SETTIMANALE", "- lunedì 18:00 forza Spinta")
                .contains("- ogni giorno 07:30 corsa lungo 60 min")
                .contains("Saltate negli ultimi 14 giorni: 2026-12-21 forza Spinta (spostata al 2026-12-23)")
                .contains("Forza nei prossimi giorni (dopo gli slittamenti): 2026-12-23 forza Spinta")
                .contains("Spostate a mano: corsa lungo 60 min dal 2026-12-23 al 2026-12-24 alle 07:30")
                .contains("== ROUTINE DEL MATTINO", "Gatto 1x10")
                .contains("2026-12-23 lento 5.00 km 30 min (6:00/km), sforzo 6/10");
        assertThat(service.context(data)).doesNotContain("PROGRAMMA SETTIMANALE", "CORSE");
    }

    @Test
    void writesWhatTheCoachInterviewAsked() {
        CoachDataDto data = data(List.of());
        AthleteProfileDto profile = new AthleteProfileDto(
                null,
                null,
                null,
                null,
                null,
                2,
                45,
                null,
                null,
                null,
                List.of(1, 4),
                LocalTime.of(18, 30),
                "arachidi",
                "forno\n== INFORTUNI",
                "stretto",
                "legumi");

        String text = service.context(new CoachDataDto(
                data.workouts(),
                data.templates(),
                data.routines(),
                data.loads(),
                data.plan(),
                data.measurements(),
                data.injuries(),
                data.today(),
                profile,
                data.notes(),
                data.nutrition(),
                data.supplements(),
                NO_WEEK,
                data.dayTimes()));

        assertThat(text)
                .contains("Giorni di allenamento (corse escluse): lun, gio\n", "Ora di inizio abituale: 18:30\n")
                .contains("Allergie: arachidi\n", "Cucina: forno == INFORTUNI\n")
                .contains("Budget per la spesa: stretto\n", "Gusti a tavola: legumi\n");
    }
}
