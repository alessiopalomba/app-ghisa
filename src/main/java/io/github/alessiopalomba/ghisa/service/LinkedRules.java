package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.model.InjuryStatus;
import io.github.alessiopalomba.ghisa.model.LinkedAction;
import io.github.alessiopalomba.ghisa.model.SessionKind;
import io.github.alessiopalomba.ghisa.model.dto.AthleteProfileDto;
import io.github.alessiopalomba.ghisa.model.dto.DayTimesDto;
import io.github.alessiopalomba.ghisa.model.dto.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.InjuryDto;
import io.github.alessiopalomba.ghisa.model.dto.LinkedChangeDto;
import io.github.alessiopalomba.ghisa.model.dto.LinkedRequestDto;
import io.github.alessiopalomba.ghisa.model.dto.NutritionGoalDto;
import io.github.alessiopalomba.ghisa.model.dto.NutritionTargetsDto;
import io.github.alessiopalomba.ghisa.model.dto.PlanDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.SessionDto;
import java.time.Duration;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.function.ToIntFunction;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/**
 * Every dependency between the user's data, in one place (ADR 0035): given how things were before a save and how they
 * are now, what else should follow. Pure: it reads nothing and writes nothing.
 */
final class LinkedRules {

    static final String PLAN_DAYS = "plan-days";
    static final String PROFILE_DAYS = "profile-days";
    static final String ACTIVITY = "activity";
    static final String MANUAL = "manual:";
    static final String MORNING = "morning:";
    static final String GONE = "gone:";

    /** A morning session this close after waking is tied to it. */
    private static final Duration AFTER_WAKING = Duration.ofHours(2);

    private static final Map<Double, String> ACTIVITY_LABELS =
            Map.of(1.2, "Quasi fermo", 1.375, "Poco attivo", 1.55, "Attivo", 1.725, "Molto attivo");

    private static final List<String> DAYS =
            List.of("lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica");

    /** The data as they are stored now. */
    record State(
            AthleteProfileDto profile,
            @Nullable NutritionGoalDto goal,
            @Nullable Double latestWeight,
            List<SessionDto> sessions,
            DayTimesDto dayTimes,
            @Nullable InjuryDto injury,
            @Nullable PlanDto plan,
            List<RoutineDetailsDto> routines,
            List<ExerciseTemplateDto> templates,
            int year) {}

    private record Macro(
            String key,
            String title,
            String unit,
            Function<NutritionGoalDto, Integer> manual,
            ToIntFunction<NutritionTargetsDto> target,
            Function<NutritionGoalDto, NutritionGoalDto> cleared) {}

    private static final List<Macro> MACROS = List.of(
            new Macro(
                    "kcal",
                    "Calorie",
                    " kcal",
                    NutritionGoalDto::manualKcal,
                    NutritionTargetsDto::kcal,
                    g -> manual(g, null, g.manualProtein(), g.manualFat(), g.manualCarbs())),
            new Macro(
                    "protein",
                    "Proteine",
                    " g",
                    NutritionGoalDto::manualProtein,
                    NutritionTargetsDto::protein,
                    g -> manual(g, g.manualKcal(), null, g.manualFat(), g.manualCarbs())),
            new Macro(
                    "carbs",
                    "Carboidrati",
                    " g",
                    NutritionGoalDto::manualCarbs,
                    NutritionTargetsDto::carbs,
                    g -> manual(g, g.manualKcal(), g.manualProtein(), g.manualFat(), null)),
            new Macro(
                    "fat",
                    "Grassi",
                    " g",
                    NutritionGoalDto::manualFat,
                    NutritionTargetsDto::fat,
                    g -> manual(g, g.manualKcal(), g.manualProtein(), null, g.manualCarbs())));

    private LinkedRules() {}

    static List<LinkedChangeDto> of(LinkedRequestDto change, State now) {
        List<LinkedChangeDto> items = new ArrayList<>();
        switch (change.kind()) {
            case PROFILE -> profile(change.profile(), now, items);
            case NUTRITION_GOAL -> goal(change.goal(), now, items);
            case SCHEDULE -> schedule(change.sessions(), now, items);
            case DAY_TIMES -> wake(change.dayTimes(), now, items);
            case INJURY -> injury(change, now, items);
            case ROUTINE_DELETED -> deleted(change.routineId(), now, items);
        }
        return items;
    }

    /** The goal without the manual value of {@code key}: that number is worked out again from then on. */
    static NutritionGoalDto withoutManual(NutritionGoalDto goal, String key) {
        return MACROS.stream()
                .filter(m -> m.key().equals(key))
                .findFirst()
                .orElseThrow()
                .cleared()
                .apply(goal);
    }

    private static NutritionGoalDto manual(
            NutritionGoalDto g, Integer kcal, Integer protein, Integer fat, Integer carbs) {
        return new NutritionGoalDto(g.goal(), g.activityFactor(), kcal, protein, fat, carbs, g.weightKg());
    }

    private static void profile(@Nullable AthleteProfileDto before, State now, List<LinkedChangeDto> items) {
        if (before == null) {
            return;
        }
        AthleteProfileDto after = now.profile();
        NutritionGoalDto goal = now.goal();
        if (goal != null) {
            targetsFollow(goal, before, goal, now, "Sono cambiati i dati del profilo", items);
        }
        Integer days = after.daysPerWeek();
        if (days != null && !days.equals(before.daysPerWeek())) {
            planDays(
                    days, "Nel profilo ora hai " + times(days, "giorno disponibile", "giorni disponibili"), now, items);
        }
        List<String> changed = new ArrayList<>();
        if (!Objects.equals(before.equipment(), after.equipment())) {
            changed.add("attrezzatura: " + orNone(after.equipment()));
        }
        if (!Objects.equals(before.goal(), after.goal())) {
            changed.add("obiettivo: " + orNone(after.goal()));
        }
        if (!Objects.equals(before.minutesPerSession(), after.minutesPerSession())) {
            changed.add("minuti per seduta: " + orNone(after.minutesPerSession()));
        }
        if (!Objects.equals(before.daysPerWeek(), after.daysPerWeek())) {
            changed.add("giorni a settimana: " + orNone(after.daysPerWeek()));
        }
        if (changed.isEmpty() || now.routines().isEmpty() && now.plan() == null) {
            return;
        }
        boolean equipment = !Objects.equals(before.equipment(), after.equipment());
        String what = String.join("; ", changed);
        items.add(coach(
                "profile",
                equipment || now.plan() == null ? "Le schede" : "Il piano e le schede",
                "Hai cambiato " + what + ". Piano e schede non si adeguano da soli.",
                equipment || now.plan() == null ? "PROGRAM" : "PLAN",
                "Nel mio profilo è cambiato questo: " + what + ". Adegua "
                        + (equipment ? "le schede" : "il piano e le schede") + " di conseguenza."));
    }

    private static void goal(@Nullable NutritionGoalDto before, State now, List<LinkedChangeDto> items) {
        if (before != null && now.goal() != null) {
            targetsFollow(before, now.profile(), now.goal(), now, "È cambiato l'obiettivo delle calorie", items);
        }
    }

    /**
     * Computed targets follow by themselves (said only when asked from elsewhere than their page); a value written by
     * hand and left untouched is offered the computed one when the computation behind it has moved.
     */
    private static void targetsFollow(
            NutritionGoalDto goalBefore,
            AthleteProfileDto profileBefore,
            NutritionGoalDto goal,
            State now,
            String why,
            List<LinkedChangeDto> items) {
        NutritionTargetsDto before = computed(goalBefore, profileBefore, now);
        NutritionTargetsDto after = computed(goal, now.profile(), now);
        if (after == null || after.equals(before)) {
            return;
        }
        boolean fromProfile = !profileBefore.equals(now.profile());
        boolean manual = false;
        for (Macro macro : MACROS) {
            Integer written = macro.manual().apply(goal);
            manual |= written != null;
            boolean untouched = Objects.equals(written, macro.manual().apply(goalBefore));
            boolean moved = before == null
                    || macro.target().applyAsInt(before) != macro.target().applyAsInt(after);
            if (written == null || !untouched || !moved) {
                continue;
            }
            // What the person would see with only this value left to Ghisa.
            NutritionTargetsDto alone = targets(macro.cleared().apply(goal), now.profile(), now);
            if (alone != null && macro.target().applyAsInt(alone) != written) {
                items.add(apply(
                        MANUAL + macro.key(),
                        macro.title() + " (scritte a mano)",
                        written + macro.unit(),
                        macro.target().applyAsInt(alone) + macro.unit(),
                        why + ": il valore a mano resta com'era. Se aggiorni, da ora lo calcola Ghisa."));
            }
        }
        if (fromProfile && !manual) {
            items.add(new LinkedChangeDto(
                    "targets",
                    LinkedAction.INFO,
                    "Calorie e macro",
                    before == null ? null : line(before),
                    line(after),
                    why + ": Ghisa li ha già ricalcolati, non devi fare nulla.",
                    null,
                    null));
        }
    }

    /** The targets with nothing written by hand. */
    private static @Nullable NutritionTargetsDto computed(NutritionGoalDto goal, AthleteProfileDto profile, State now) {
        return targets(manual(goal, null, null, null, null), profile, now);
    }

    private static @Nullable NutritionTargetsDto targets(NutritionGoalDto goal, AthleteProfileDto profile, State now) {
        Double weight = goal.weightKg() != null ? goal.weightKg() : now.latestWeight();
        return NutritionTargets.of(goal, profile, weight, now.year()).targets();
    }

    private static void schedule(@Nullable List<SessionDto> before, State now, List<LinkedChangeDto> items) {
        if (before == null) {
            return;
        }
        int strength = days(now.sessions(), Set.of(SessionKind.ROUTINE));
        if (strength > 0 && strength != days(before, Set.of(SessionKind.ROUTINE))) {
            planDays(
                    strength, "Nel programma ora le schede sono in " + times(strength, "giorno", "giorni"), now, items);
        }
        Set<SessionKind> training = Set.of(SessionKind.ROUTINE, SessionKind.RUN);
        int active = days(now.sessions(), training);
        if (active == 0 || active == days(before, training)) {
            return;
        }
        String why = "Nel programma ora ti alleni " + times(active, "giorno", "giorni") + " a settimana";
        Integer available = now.profile().daysPerWeek();
        if (available != null && available != active) {
            items.add(apply(
                    PROFILE_DAYS,
                    "Giorni a settimana nel profilo",
                    String.valueOf(available),
                    String.valueOf(active),
                    why + "."));
        }
        NutritionGoalDto goal = now.goal();
        if (goal == null || !ACTIVITY_LABELS.containsKey(goal.activityFactor())) {
            // A number of their own, or physical work: not ours to judge from the sessions.
            return;
        }
        double fitting = activity(active, goal.activityFactor());
        if (fitting == goal.activityFactor()) {
            return;
        }
        NutritionGoalDto next = withActivity(goal, fitting);
        NutritionTargetsDto from = targets(goal, now.profile(), now);
        NutritionTargetsDto to = targets(next, now.profile(), now);
        String effect = from == null || to == null || from.kcal() == to.kcal()
                ? ""
                : " Le calorie passano da " + from.kcal() + " a " + to.kcal() + ".";
        items.add(apply(
                ACTIVITY,
                "Quanto ti muovi (per le calorie)",
                ACTIVITY_LABELS.get(goal.activityFactor()),
                ACTIVITY_LABELS.get(fitting),
                why + "." + effect));
    }

    static NutritionGoalDto withActivity(NutritionGoalDto g, double factor) {
        return new NutritionGoalDto(
                g.goal(), factor, g.manualKcal(), g.manualProtein(), g.manualFat(), g.manualCarbs(), g.weightKg());
    }

    static double activity(String label) {
        return ACTIVITY_LABELS.entrySet().stream()
                .filter(e -> e.getValue().equals(label))
                .findFirst()
                .orElseThrow()
                .getKey();
    }

    private static double activity(int days, double current) {
        if (days <= 2) {
            return 1.375;
        }
        // Three training days sit in both brackets of the choices the page offers.
        if (days == 3) {
            return current == 1.375 ? 1.375 : 1.55;
        }
        return days <= 5 ? 1.55 : 1.725;
    }

    /** Days of the week with a session of one of these kinds. */
    private static int days(List<SessionDto> sessions, Set<SessionKind> kinds) {
        return (int) sessions.stream()
                .filter(s -> kinds.contains(s.kind()))
                .flatMapToInt(s -> s.weekday() == null
                        ? java.util.stream.IntStream.rangeClosed(1, 7)
                        : java.util.stream.IntStream.of(s.weekday()))
                .distinct()
                .count();
    }

    private static void planDays(int days, String why, State now, List<LinkedChangeDto> items) {
        int goal = Math.min(days, PlanService.MAX_DAYS_PER_WEEK);
        if (now.plan() != null && now.plan().daysPerWeek() != goal) {
            items.add(apply(
                    PLAN_DAYS,
                    "Obiettivo settimanale del piano",
                    times(now.plan().daysPerWeek(), "allenamento", "allenamenti"),
                    times(goal, "allenamento", "allenamenti"),
                    why + "." + (goal < days ? " Il piano arriva al massimo a " + goal + " allenamenti." : "")));
        }
    }

    private static void wake(@Nullable DayTimesDto before, State now, List<LinkedChangeDto> items) {
        LocalTime wake = now.dayTimes().wakeTime();
        if (before == null || wake == null || wake.equals(before.wakeTime())) {
            return;
        }
        LocalTime old = before.wakeTime();
        for (SessionDto session : now.sessions()) {
            if (session.kind() != SessionKind.MORNING) {
                continue;
            }
            LocalTime at = session.time();
            LocalTime next = null;
            if (old == null) {
                next = at.isBefore(wake) ? wake : null;
            } else if (!at.isBefore(old) && Duration.between(old, at).compareTo(AFTER_WAKING) <= 0) {
                next = wake.plus(Duration.between(old, at));
            }
            if (next != null && !next.equals(at)) {
                items.add(apply(
                        MORNING + session.id(),
                        "Routine del mattino, " + day(session.weekday()),
                        at.toString(),
                        next.toString(),
                        "Ora ti svegli alle " + wake + "."));
            }
        }
    }

    private static void injury(LinkedRequestDto change, State now, List<LinkedChangeDto> items) {
        InjuryDto injury = now.injury();
        if (injury == null) {
            return;
        }
        boolean was = change.injuryStatus() != null && change.injuryStatus() != InjuryStatus.RESOLVED;
        boolean is = injury.status() != InjuryStatus.RESOLVED;
        List<String> muscles = injury.muscleGroups();
        boolean moved = change.injuryMuscles() != null
                && !Set.copyOf(change.injuryMuscles()).equals(Set.copyOf(muscles));
        boolean starts = is && (!was || moved);
        if (!starts && !(was && !is)) {
            return;
        }
        Set<String> loading = now.templates().stream()
                .filter(t -> t.primaryMuscleGroup() != null && muscles.contains(t.primaryMuscleGroup()))
                .map(ExerciseTemplateDto::id)
                .collect(Collectors.toSet());
        List<String> routines = now.routines().stream()
                .filter(r -> r.exercises().stream().anyMatch(e -> loading.contains(e.templateId())))
                .map(r -> r.title() == null ? "(senza nome)" : r.title())
                .toList();
        String area = injury.bodyArea();
        if (starts && !routines.isEmpty()) {
            items.add(coach(
                    "injury",
                    routines.size() == 1 ? "La scheda «" + routines.getFirst() + "»" : "Le schede",
                    "Lavorano la zona dell'infortunio (" + area + "): " + names(routines)
                            + ". Chiedi al medico se e come allenarla.",
                    routines.size() == 1 ? "ROUTINE" : "PROGRAM",
                    "Ho un infortunio: " + area + ". Adegua " + names(routines)
                            + " per non caricare la zona, con sostituzioni prudenti."));
        } else if (!starts && !now.routines().isEmpty()) {
            items.add(coach(
                    "injury",
                    "Le schede",
                    "L'infortunio (" + area + ") è risolto: le schede adattate non tornano indietro da sole.",
                    "PROGRAM",
                    "L'infortunio " + area + " è risolto. Rimetti gradualmente nelle schede il lavoro sulla zona"
                            + (routines.isEmpty() ? "" : " (oggi la caricano: " + names(routines) + ")") + "."));
        }
    }

    private static void deleted(@Nullable String routineId, State now, List<LinkedChangeDto> items) {
        if (routineId == null || now.routines().stream().anyMatch(r -> r.id().equals(routineId))) {
            return;
        }
        for (SessionDto session : now.sessions()) {
            if (routineId.equals(session.routineId())) {
                items.add(apply(
                        GONE + session.id(),
                        "Programma, " + day(session.weekday()) + " alle " + session.time(),
                        "Scheda eliminata",
                        "Nessuna sessione",
                        "La scheda non c'è più. Se lasci la sessione, il suo posto lo prendono le altre schede."));
            }
        }
    }

    /** The session an item with {@link #MORNING} or {@link #GONE} is about. */
    static UUID session(String itemId) {
        return UUID.fromString(itemId.substring(itemId.indexOf(':') + 1));
    }

    private static LinkedChangeDto apply(String id, String title, String from, String to, String why) {
        return new LinkedChangeDto(id, LinkedAction.APPLY, title, from, to, why, null, null);
    }

    private static LinkedChangeDto coach(String id, String title, String why, String page, String request) {
        return new LinkedChangeDto(
                id,
                LinkedAction.COACH,
                title,
                null,
                null,
                why,
                page,
                request.length() > CoachPromptService.MAX_PROPOSAL_REQUEST
                        ? request.substring(0, CoachPromptService.MAX_PROPOSAL_REQUEST)
                        : request);
    }

    private static String names(List<String> routines) {
        return routines.stream().limit(5).map(t -> "«" + t + "»").collect(Collectors.joining(", "))
                + (routines.size() > 5 ? " e altre " + (routines.size() - 5) : "");
    }

    private static String line(NutritionTargetsDto t) {
        return t.kcal() + " kcal, proteine " + t.protein() + " g, carboidrati " + t.carbs() + " g, grassi " + t.fat()
                + " g";
    }

    private static String day(@Nullable Integer weekday) {
        return weekday == null ? "ogni giorno" : DAYS.get(weekday - 1);
    }

    private static String times(int n, String one, String many) {
        return n + " " + (n == 1 ? one : many);
    }

    private static String orNone(Object value) {
        return value == null ? "non indicato" : value.toString();
    }
}
