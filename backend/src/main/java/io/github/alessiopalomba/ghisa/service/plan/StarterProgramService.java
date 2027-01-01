package io.github.alessiopalomba.ghisa.service.plan;

import static io.github.alessiopalomba.ghisa.service.plan.StarterSlot.BICEPS;
import static io.github.alessiopalomba.ghisa.service.plan.StarterSlot.CHEST;
import static io.github.alessiopalomba.ghisa.service.plan.StarterSlot.DEAD_BUG;
import static io.github.alessiopalomba.ghisa.service.plan.StarterSlot.GLUTES;
import static io.github.alessiopalomba.ghisa.service.plan.StarterSlot.HINGE;
import static io.github.alessiopalomba.ghisa.service.plan.StarterSlot.INCLINE_CHEST;
import static io.github.alessiopalomba.ghisa.service.plan.StarterSlot.LUNGE;
import static io.github.alessiopalomba.ghisa.service.plan.StarterSlot.PLANK;
import static io.github.alessiopalomba.ghisa.service.plan.StarterSlot.PULLDOWN;
import static io.github.alessiopalomba.ghisa.service.plan.StarterSlot.ROW;
import static io.github.alessiopalomba.ghisa.service.plan.StarterSlot.SHOULDERS;
import static io.github.alessiopalomba.ghisa.service.plan.StarterSlot.SQUAT;
import static io.github.alessiopalomba.ghisa.service.plan.StarterSlot.TRICEPS;

import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.AthleteProfileDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.ProgramDayDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditSetDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.StarterProgramDto;
import io.github.alessiopalomba.ghisa.model.profile.InjuryStatus;
import io.github.alessiopalomba.ghisa.service.exercises.ExerciseLibrary;
import io.github.alessiopalomba.ghisa.service.profile.InjuryService;
import io.github.alessiopalomba.ghisa.service.profile.ProfileService;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;

/** The programme for who has no coach: fixed rules over the catalogue and the saved profile, nothing saved (ADR 0043). */
@Service
public class StarterProgramService {

    private static final int MIN_DAYS = 2;
    private static final int MAX_DAYS = 4;
    private static final int DEFAULT_DAYS = 3;
    private static final int DEFAULT_MINUTES = 60;
    private static final int SHORT_SESSION_MINUTES = 30;
    private static final int MEDIUM_SESSION_MINUTES = 45;
    private static final int SHORT_SESSION_EXERCISES = 4;
    private static final int MIN_REPS = 8;
    private static final int MAX_REPS = 12;
    private static final int HOLD_SECONDS = 30;
    private static final int MULTI_JOINT_REST_SECONDS = 120;
    private static final int REST_SECONDS = 90;
    private static final String NO_EQUIPMENT = "none";

    /** The labels of the interview ({@code EQUIPMENT} in the web's interview.ts), lower case. */
    private static final Map<String, List<String>> EQUIPMENT_BY_CHOICE = Map.of(
            "palestra completa", List.of("machine", "dumbbell", "barbell"),
            "manubri", List.of("dumbbell"),
            "bilanciere", List.of("barbell"),
            "elastici", List.of("resistance_band"),
            "corpo libero", List.of());

    private record Day(String name, List<StarterSlot> slots) {}

    private static final List<Day> FULL_BODY = List.of(
            new Day("Tutto il corpo A", List.of(SQUAT, CHEST, ROW, HINGE, PLANK)),
            new Day("Tutto il corpo B", List.of(LUNGE, SHOULDERS, PULLDOWN, GLUTES, DEAD_BUG)),
            new Day("Tutto il corpo C", List.of(SQUAT, INCLINE_CHEST, ROW, HINGE, PLANK)));

    private static final List<Day> UPPER_LOWER = List.of(
            new Day("Parte alta A", List.of(CHEST, ROW, SHOULDERS, PULLDOWN, BICEPS)),
            new Day("Gambe e addome A", List.of(SQUAT, HINGE, LUNGE, PLANK)),
            new Day("Parte alta B", List.of(INCLINE_CHEST, PULLDOWN, SHOULDERS, ROW, TRICEPS)),
            new Day("Gambe e addome B", List.of(LUNGE, GLUTES, SQUAT, HINGE, DEAD_BUG)));

    private final ProfileService profiles;
    private final InjuryService injuries;
    private final Map<String, ExerciseTemplateDto> catalog;

    public StarterProgramService(ProfileService profiles, InjuryService injuries, ExerciseLibrary library) {
        this.profiles = profiles;
        this.injuries = injuries;
        this.catalog =
                library.templates().stream().collect(Collectors.toMap(ExerciseTemplateDto::id, Function.identity()));
    }

    public StarterProgramDto propose() {
        AthleteProfileDto profile = profiles.get();
        int days = days(profile);
        int minutes = Objects.requireNonNullElse(profile.minutesPerSession(), DEFAULT_MINUTES);
        Set<String> equipment = equipment(profile.equipment());
        List<Day> week = days == MAX_DAYS ? UPPER_LOWER : FULL_BODY.subList(0, days);
        return new StarterProgramDto(
                "Programma base",
                rationale(days, equipment),
                week.stream().map(day -> day(day, equipment, minutes)).toList(),
                0,
                injuries.list().stream()
                        .filter(i -> i.status() != InjuryStatus.RESOLVED)
                        .toList());
    }

    private static int days(AthleteProfileDto profile) {
        Integer wanted = profile.daysPerWeek();
        if (wanted == null
                && profile.trainingWeekdays() != null
                && !profile.trainingWeekdays().isEmpty()) {
            wanted = profile.trainingWeekdays().size();
        }
        return Math.clamp(Objects.requireNonNullElse(wanted, DEFAULT_DAYS), MIN_DAYS, MAX_DAYS);
    }

    /**
     * The catalogue's equipment keys for the choices of the interview; the own body is always there. The saved line is
     * the chosen labels, then the user's own words: reading stops at the first part that is not a label, because free
     * text cannot be trusted ("niente manubri") and less equipment is the safe mistake.
     */
    private static Set<String> equipment(String saved) {
        return Stream.concat(
                        Stream.of(NO_EQUIPMENT),
                        Arrays.stream(Objects.requireNonNullElse(saved, "").split(","))
                                .map(part -> part.strip().toLowerCase(Locale.ITALIAN))
                                .takeWhile(EQUIPMENT_BY_CHOICE::containsKey)
                                .flatMap(part -> EQUIPMENT_BY_CHOICE.get(part).stream()))
                .collect(Collectors.toUnmodifiableSet());
    }

    private ProgramDayDto day(Day day, Set<String> equipment, int minutes) {
        int sets = minutes <= MEDIUM_SESSION_MINUTES ? 2 : 3;
        List<RoutineEditExerciseDto> exercises = day.slots().stream()
                .limit(
                        minutes <= SHORT_SESSION_MINUTES
                                ? SHORT_SESSION_EXERCISES
                                : day.slots().size())
                .flatMap(slot -> exercise(slot, equipment, sets).stream())
                .distinct()
                .toList();
        return new ProgramDayDto(day.name(), exercises, List.of());
    }

    /** Empty when no exercise of the movement can be done with what there is (no curl without a weight or a band). */
    private Optional<RoutineEditExerciseDto> exercise(StarterSlot slot, Set<String> equipment, int sets) {
        return slot.exerciseIds.stream()
                .map(catalog::get)
                .filter(e -> equipment.contains(e.equipment()))
                .findFirst()
                .map(chosen -> new RoutineEditExerciseDto(
                        chosen.id(),
                        chosen.title(),
                        null,
                        slot.multiJoint ? MULTI_JOINT_REST_SECONDS : REST_SECONDS,
                        List.of(),
                        Collections.nCopies(sets, target(chosen))));
    }

    private static RoutineEditSetDto target(ExerciseTemplateDto exercise) {
        return "duration".equals(exercise.type())
                ? new RoutineEditSetDto("normal", null, null, null, null, null, HOLD_SECONDS, null)
                : new RoutineEditSetDto("normal", null, null, MIN_REPS, MAX_REPS, null, null, null);
    }

    private static String rationale(int days, Set<String> equipment) {
        String split = days == MAX_DAYS ? "parte alta e gambe a giorni alterni" : "tutto il corpo a ogni allenamento";
        String text =
                "%d allenamenti a settimana, %s. Fai da %d a %d ripetizioni con un peso che controlli bene: quando ne fai più di %d, aumentalo un poco."
                        .formatted(days, split, MIN_REPS, MAX_REPS, MAX_REPS);
        if (equipment.size() == 1) {
            text += " Usa solo il corpo libero: il rematore vuole un asciugamano e una porta chiusa.";
        }
        return text + " Sono regole fisse, non tengono conto di infortuni o dolori: controlla gli esercizi.";
    }
}
