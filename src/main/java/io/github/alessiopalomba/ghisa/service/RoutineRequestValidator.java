package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.dto.RoutineEditExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineEditSetDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineProgramRequestDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineUpdateRequestDto;
import java.util.List;
import java.util.Set;

/**
 * Checks the user's new version of a routine before anything is sent to Hevy (ADR 0018). The editor checks too,
 * but only this is a guarantee. Messages are written for the user, in Italian, and say which exercise or set.
 */
public final class RoutineRequestValidator {

    static final int MAX_TITLE = 120;
    static final int MAX_EXERCISES = 30;
    static final int MAX_PROGRAM_DAYS = 7;
    static final int MAX_SETS = 30;
    static final int MAX_NOTES = 5;
    static final int MAX_NOTE_LENGTH = 10_000;
    static final Set<String> SET_TYPES = Set.of("warmup", "normal", "failure", "dropset");

    private RoutineRequestValidator() {}

    /** @param knownTemplateIds the exercise templates we have stored: the only exercises a routine may use */
    public static void check(RoutineUpdateRequestDto request, Set<String> knownTemplateIds) {
        checkTitle(request);
        if (request.expectedUpdatedAt() == null) {
            throw new InvalidRequestException("Manca la data dell'ultima versione letta: ricarica la scheda.");
        }
        checkExercises(request, knownTemplateIds);
    }

    /** A routine that does not exist yet has no version to compare: everything else is checked the same. */
    public static void checkNew(RoutineUpdateRequestDto request, Set<String> knownTemplateIds) {
        checkTitle(request);
        checkExercises(request, knownTemplateIds);
    }

    /** A program is a folder with 1 to {@value #MAX_PROGRAM_DAYS} days, each checked like a new routine. */
    public static void checkProgram(RoutineProgramRequestDto request, Set<String> knownTemplateIds) {
        String title = request.folderTitle();
        if (title == null || title.isBlank()) {
            throw new InvalidRequestException("Il programma ha bisogno di un nome.");
        }
        if (title.length() > MAX_TITLE) {
            throw new InvalidRequestException(
                    "Il nome del programma è troppo lungo (massimo " + MAX_TITLE + " caratteri).");
        }
        if (request.routines().isEmpty() || request.routines().size() > MAX_PROGRAM_DAYS) {
            throw new InvalidRequestException("Un programma ha da 1 a " + MAX_PROGRAM_DAYS + " giorni.");
        }
        request.routines().forEach(routine -> checkNew(routine, knownTemplateIds));
    }

    private static void checkTitle(RoutineUpdateRequestDto request) {
        if (request.title() == null || request.title().isBlank()) {
            throw new InvalidRequestException("La scheda ha bisogno di un nome.");
        }
        if (request.title().length() > MAX_TITLE) {
            throw new InvalidRequestException(
                    "Il nome della scheda è troppo lungo (massimo " + MAX_TITLE + " caratteri).");
        }
    }

    private static void checkExercises(RoutineUpdateRequestDto request, Set<String> knownTemplateIds) {
        List<RoutineEditExerciseDto> exercises = request.exercises();
        if (exercises.isEmpty() || exercises.size() > MAX_EXERCISES) {
            throw new InvalidRequestException("Una scheda ha da 1 a " + MAX_EXERCISES + " esercizi.");
        }
        for (int i = 0; i < exercises.size(); i++) {
            checkExercise(exercises.get(i), "Esercizio " + (i + 1), knownTemplateIds);
        }
    }

    private static void checkExercise(RoutineEditExerciseDto exercise, String where, Set<String> knownTemplateIds) {
        if (exercise.templateId() == null || !knownTemplateIds.contains(exercise.templateId())) {
            throw new InvalidRequestException(where + ": esercizio sconosciuto. Scegline uno dall'elenco.");
        }
        range(exercise.restSeconds(), 0, 3600, where + ": il recupero va da 0 a 3600 secondi.");
        range(
                exercise.supersetId(),
                0,
                MAX_EXERCISES,
                where + ": il numero di superserie va da 0 a " + MAX_EXERCISES + ".");
        if (exercise.notes().size() > MAX_NOTES) {
            throw new InvalidRequestException(where + ": al massimo " + MAX_NOTES + " note.");
        }
        for (String note : exercise.notes()) {
            if (note == null || note.isBlank() || note.length() > MAX_NOTE_LENGTH) {
                throw new InvalidRequestException(where + ": ogni nota ha da 1 a " + MAX_NOTE_LENGTH + " caratteri.");
            }
        }
        if (exercise.sets().isEmpty() || exercise.sets().size() > MAX_SETS) {
            throw new InvalidRequestException(where + ": servono da 1 a " + MAX_SETS + " serie.");
        }
        for (int i = 0; i < exercise.sets().size(); i++) {
            checkSet(exercise.sets().get(i), where + ", serie " + (i + 1));
        }
    }

    private static void checkSet(RoutineEditSetDto set, String where) {
        if (set.type() == null || !SET_TYPES.contains(set.type())) {
            throw new InvalidRequestException(where + ": tipo di serie non valido.");
        }
        range(set.weightKg(), 0, 1000, where + ": il peso va da 0 a 1000 kg.");
        range(set.reps(), 0, 1000, where + ": le ripetizioni vanno da 0 a 1000.");
        range(set.repRangeStart(), 0, 1000, where + ": l'intervallo di ripetizioni va da 0 a 1000.");
        range(set.repRangeEnd(), 0, 1000, where + ": l'intervallo di ripetizioni va da 0 a 1000.");
        if (set.repRangeStart() != null && set.repRangeEnd() != null && set.repRangeStart() > set.repRangeEnd()) {
            throw new InvalidRequestException(where + ": nell'intervallo di ripetizioni l'inizio supera la fine.");
        }
        range(set.distanceMeters(), 0, 1_000_000, where + ": la distanza va da 0 a 1.000.000 metri.");
        range(set.durationSeconds(), 0, 86_400, where + ": la durata va da 0 a 86.400 secondi.");
        range(set.customMetric(), 0, 100_000, where + ": il valore personalizzato va da 0 a 100.000.");
    }

    private static void range(Number value, double min, double max, String message) {
        if (value != null
                && (Double.isNaN(value.doubleValue()) || value.doubleValue() < min || value.doubleValue() > max)) {
            throw new InvalidRequestException(message);
        }
    }
}
