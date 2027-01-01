package io.github.alessiopalomba.ghisa.service.coach.context;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.model.coach.ClaudeTask;
import io.github.alessiopalomba.ghisa.model.dto.coach.CoachDataDto;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExercisePointDto;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseSummaryDto;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.history.SetDto;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.metrics.SignalDto;
import io.github.alessiopalomba.ghisa.service.exercises.ExerciseLibrary;
import io.github.alessiopalomba.ghisa.service.metrics.ExerciseMetricsService;
import io.github.alessiopalomba.ghisa.service.metrics.SummaryService;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * Writes what the app knows about the user as one block of text for Claude (ADR 0017): Claude has no tools, so this
 * text is everything it sees. Compact on purpose: the last workouts, the best-known exercises, plans, measurements
 * and injuries. Cut at {@link #MAX_CHARS}.
 */
@Service
public class ChatContextService {

    static final int MAX_CHARS = 14_000;
    private static final int WORKOUTS_SHOWN = 8;
    private static final int EXERCISES_SHOWN = 25;
    private static final int SESSIONS_SHOWN = 4;

    private final SummaryService summaryService;
    private final ExerciseMetricsService exerciseMetrics;
    private final ExerciseLibrary library;
    private final ZoneId zone;

    public ChatContextService(
            SummaryService summaryService,
            ExerciseMetricsService exerciseMetrics,
            ExerciseLibrary library,
            GhisaProperties properties) {
        this.library = library;
        this.summaryService = summaryService;
        this.exerciseMetrics = exerciseMetrics;
        this.zone = properties.zone();
    }

    public String context(CoachDataDto data) {
        return context(data, ClaudeTask.CHAT);
    }

    /** Each kind of request gets only what it needs: every section is paid each time. */
    public String context(CoachDataDto data, ClaudeTask task) {
        StringBuilder text =
                new StringBuilder("DATA DI OGGI: ").append(data.today()).append("\n\n");
        // What must never be lost comes first: the text is cut at the end.
        text.append("== PROFILO\n").append(ProfileSection.of(data.profile(), data.today()));
        text.append("\n== COSE DA RICORDARE\n")
                .append(
                        data.notes().isEmpty()
                                ? "nessuna\n"
                                : data.notes().stream()
                                        .map(n -> "- " + n.text() + "\n")
                                        .collect(Collectors.joining()));
        text.append(DayTimeSection.of(data.dayTimes()));
        text.append("\n== INFORTUNI\n").append(ContextSections.injuries(data.injuries()));
        text.append(CheckSection.of(data.week().checks(), data.today()));
        text.append(HealthSection.of(data.week().health()));
        text.append("\n== PIANO ANNUALE\n").append(PlanSection.plan(data.plan()));
        text.append(WeekSection.of(data.week()));
        // A question about one interview screen needs who this is, not the training history.
        if (task == ClaudeTask.STEP_ADVICE) {
            return cut(text);
        }
        // The workout and its comparison are in the request itself: only what food and supplements need.
        if (task == ClaudeTask.DEBRIEF) {
            text.append(NutritionSection.of(data.nutrition()));
            text.append(SupplementSection.of(data.supplements()));
            return cut(text);
        }
        text.append("\n== SEGNALAZIONI DELL'APP (regole fisse)\n");
        for (SignalDto s : summaryService
                .summary(data.workouts(), data.templates(), data.injuries(), data.today())
                .signals()) {
            text.append("- [")
                    .append(s.level())
                    .append("] ")
                    .append(s.title())
                    .append(": ")
                    .append(s.detail())
                    .append('\n');
        }
        text.append("\n== SCHEDE (serie x ripetizioni @ carico)\n")
                .append(ContextSections.routines(data.routines(), data.loads()));
        // A draft routine or run needs the training, not food and measurements.
        if (task != ClaudeTask.INJURY_ADVICE
                && task != ClaudeTask.MORNING
                && task != ClaudeTask.RUN
                && task != ClaudeTask.TODAY
                && task != ClaudeTask.REVIEW) {
            text.append(NutritionSection.of(data.nutrition()));
            text.append(SupplementSection.of(data.supplements()));
            text.append("\n== MISURE CORPOREE\n").append(ContextSections.measurements(data.measurements()));
            text.append("\n== ANDAMENTO PER MESE\n").append(MonthlyTrend.of(data.workouts(), zone));
        }
        // A whole year is planned on trends and estimated maxima, not on the single sessions.
        if (task != ClaudeTask.YEAR_PLAN) {
            text.append("\n== ULTIMI ALLENAMENTI (dal più recente)\n").append(workouts(data.workouts()));
        }
        text.append("\n== ESERCIZI (1RM stimato con Epley, ultime sedute)\n").append(exercises(data));
        // Only who names exercises needs the names; they take the room the data leave, never the place of the data.
        return task == ClaudeTask.CHAT || task == ClaudeTask.ROUTINE || task == ClaudeTask.PROGRAM
                ? withBasics(cut(text))
                : cut(text);
    }

    private String withBasics(String context) {
        Map<String, String> byMuscle = library.basics().stream()
                .collect(Collectors.groupingBy(
                        ExerciseTemplateDto::primaryMuscleGroup,
                        java.util.TreeMap::new,
                        Collectors.mapping(ExerciseTemplateDto::title, Collectors.joining("; "))));
        StringBuilder text = new StringBuilder(context);
        String header = "\n== ESERCIZI BASE DEL CATALOGO (per muscolo: usa questi nomi esatti)\n";
        for (Map.Entry<String, String> muscle : byMuscle.entrySet()) {
            String line = header + muscle.getKey() + ": " + muscle.getValue() + "\n";
            if (text.length() + line.length() <= MAX_CHARS) {
                text.append(line);
                header = "";
            }
        }
        return text.toString();
    }

    private static String cut(StringBuilder text) {
        return text.length() <= MAX_CHARS ? text.toString() : text.substring(0, MAX_CHARS) + "\n[contesto troncato]";
    }

    private String workouts(List<WorkoutDetailsDto> workouts) {
        if (workouts.isEmpty()) {
            return "nessun allenamento\n";
        }
        return workouts.stream()
                        .sorted(Comparator.comparing(WorkoutDetailsDto::startTime)
                                .reversed())
                        .limit(WORKOUTS_SHOWN)
                        .map(w -> w.startTime().atZone(zone).toLocalDate() + " " + (w.title() == null ? "" : w.title())
                                + ": " + byExercise(w.sets()))
                        .collect(Collectors.joining("\n"))
                + "\n";
    }

    /** "Squat 4 serie (migliore 92.5 kg x 5); ..." from the working sets. */
    public static String byExercise(List<SetDto> sets) {
        Map<String, List<SetDto>> grouped = sets.stream()
                .filter(s -> !"warmup".equals(s.type()))
                .collect(Collectors.groupingBy(
                        s -> Objects.toString(s.exerciseTitle(), "?"),
                        java.util.LinkedHashMap::new,
                        Collectors.toList()));
        return grouped.entrySet().stream()
                .map(e -> e.getKey() + " " + e.getValue().size() + " serie" + best(e.getValue()))
                .collect(Collectors.joining("; "));
    }

    private static String best(List<SetDto> sets) {
        return sets.stream()
                .filter(s -> s.weightKg() != null && s.reps() != null)
                .max(Comparator.comparingDouble(SetDto::weightKg).thenComparingInt(SetDto::reps))
                .map(s -> " (migliore " + s.weightKg() + " kg x " + s.reps() + ")")
                .orElse("");
    }

    private String exercises(CoachDataDto data) {
        List<ExerciseSummaryDto> summaries = exerciseMetrics.summaries(data.workouts(), data.templates()).stream()
                .sorted(Comparator.comparing(ExerciseSummaryDto::lastDone).reversed())
                .limit(EXERCISES_SHOWN)
                .toList();
        if (summaries.isEmpty()) {
            return "nessun esercizio\n";
        }
        StringBuilder text = new StringBuilder();
        for (ExerciseSummaryDto s : summaries) {
            List<ExercisePointDto> history = exerciseMetrics
                    .detail(s.templateId(), data.workouts(), data.templates(), data.routines())
                    .history();
            text.append(s.title())
                    .append(s.primaryMuscleGroup() == null ? "" : " [" + s.primaryMuscleGroup() + "]")
                    .append(": sedute ")
                    .append(s.sessions())
                    .append(", ultima ")
                    .append(s.lastDone())
                    .append(", 1RM ")
                    .append(history.subList(Math.max(0, history.size() - SESSIONS_SHOWN), history.size()).stream()
                            .map(p -> p.oneRepMaxKg() == null ? "n/d" : String.valueOf(Math.round(p.oneRepMaxKg())))
                            .collect(Collectors.joining(" → ")))
                    .append(" kg\n");
        }
        return text.toString();
    }
}
