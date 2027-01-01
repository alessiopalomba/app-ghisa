package io.github.alessiopalomba.ghisa.service.week;

import static io.github.alessiopalomba.ghisa.service.history.WorkoutValidator.isText;
import static io.github.alessiopalomba.ghisa.service.history.WorkoutValidator.isWithin;
import static io.github.alessiopalomba.ghisa.service.history.WorkoutValidator.require;

import io.github.alessiopalomba.ghisa.model.dto.week.MorningExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.week.RunDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionDto;
import io.github.alessiopalomba.ghisa.model.week.SessionKind;
import io.github.alessiopalomba.ghisa.service.history.WorkoutValidator;
import io.github.alessiopalomba.ghisa.service.nutrition.NutritionValidator;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;

/** What the weekly program, the morning routine and a run sent by the client must look like (ADR 0033). */
public final class ScheduleValidator {

    static final int MAX_SESSIONS = 50;
    public static final int MAX_MORNING_EXERCISES = 30;
    private static final int MAX_SETS = 20;
    private static final int MAX_SECONDS = 3600;
    private static final int MAX_NOTES = 1000;

    private ScheduleValidator() {}

    public static void sessions(List<SessionDto> sessions) {
        require(
                sessions != null
                        && sessions.size() <= MAX_SESSIONS
                        && sessions.stream().allMatch(Objects::nonNull),
                "Programma: al massimo 50 sessioni");
        require(
                sessions.stream()
                                .map(SessionDto::id)
                                .filter(Objects::nonNull)
                                .distinct()
                                .count()
                        == sessions.size(),
                "Ogni sessione ha un codice diverso");
        sessions.forEach(ScheduleValidator::session);
    }

    private static void session(SessionDto s) {
        require(s.kind() != null && s.time() != null, "Ogni sessione ha un tipo e un orario");
        require(isWithin(s.weekday(), 1, 7), "Giorno: da 1 (lunedì) a 7");
        require(s.routineId() == null ? s.kind() != SessionKind.ROUTINE : isText(s.routineId()), "Scegli la scheda");
        require(s.kind() != SessionKind.RUN || s.runKind() != null, "Scegli il tipo di corsa");
        targets(s.durationSeconds(), s.distanceMeters());
        notes(s.notes());
    }

    public static void morning(List<MorningExerciseDto> exercises) {
        require(
                exercises != null
                        && exercises.size() <= MAX_MORNING_EXERCISES
                        && exercises.stream().allMatch(Objects::nonNull),
                "Esercizi del mattino: al massimo 30");
        for (MorningExerciseDto e : exercises) {
            require(isText(e.name()), "Nome dell'esercizio: da 1 a 200 caratteri");
            require(e.sets() != null && e.sets() >= 1 && e.sets() <= MAX_SETS, "Serie: da 1 a 20");
            require((e.reps() == null) != (e.seconds() == null), "Indica le ripetizioni oppure i secondi");
            require(isWithin(e.reps(), 1, WorkoutValidator.MAX_REPS), "Ripetizioni: da 1 a 1000");
            require(isWithin(e.seconds(), 1, MAX_SECONDS), "Secondi: da 1 a 3600");
        }
    }

    static void run(RunDto run, LocalDate today) {
        past(run.date(), today);
        require(run.kind() != null, "Scegli il tipo di corsa");
        require(run.durationSeconds() != null || run.distanceMeters() != null, "Indica la durata o la distanza");
        targets(run.durationSeconds(), run.distanceMeters());
        require(isWithin(run.effort(), 1, 10), "Sforzo: da 1 a 10");
        notes(run.notes());
    }

    /** What has been done cannot be in the future. */
    public static void past(LocalDate date, LocalDate today) {
        NutritionValidator.date(date, today);
        require(!date.isAfter(today), "Data: oggi o prima");
    }

    private static void targets(Integer seconds, Double meters) {
        require(isWithin(seconds, 1, WorkoutValidator.MAX_DURATION_SECONDS), "Durata: da 1 secondo a 24 ore");
        require(isWithin(meters, 1, WorkoutValidator.MAX_DISTANCE_METERS), "Distanza: da 1 metro a 1000 km");
    }

    private static void notes(String notes) {
        require(notes == null || isText(notes, MAX_NOTES), "Note: al massimo 1000 caratteri");
    }
}
