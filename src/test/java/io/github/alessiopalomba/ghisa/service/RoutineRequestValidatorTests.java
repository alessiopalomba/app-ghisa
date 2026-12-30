package io.github.alessiopalomba.ghisa.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.dto.RoutineEditExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineEditSetDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineUpdateRequestDto;
import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.function.UnaryOperator;
import org.junit.jupiter.api.Test;

class RoutineRequestValidatorTests {

    private static final Set<String> KNOWN = Set.of("tmpl-squat", "tmpl-bench");
    private static final Instant READ_AT = Instant.parse("2026-12-01T10:00:00Z");

    private static RoutineEditSetDto set() {
        return new RoutineEditSetDto("normal", 90.0, 8, null, null, null, null, null);
    }

    private static RoutineEditExerciseDto exercise() {
        return new RoutineEditExerciseDto("tmpl-squat", "Squat", null, 120, List.of("Pausa in buca"), List.of(set()));
    }

    private static RoutineUpdateRequestDto request() {
        return new RoutineUpdateRequestDto("Giorno gambe", READ_AT, List.of(exercise()));
    }

    private static RoutineUpdateRequestDto withSet(UnaryOperator<RoutineEditSetDto> change) {
        RoutineEditExerciseDto e = exercise();
        return new RoutineUpdateRequestDto(
                "A",
                READ_AT,
                List.of(new RoutineEditExerciseDto(
                        e.templateId(),
                        e.title(),
                        e.supersetId(),
                        e.restSeconds(),
                        e.notes(),
                        List.of(change.apply(set())))));
    }

    private static RoutineUpdateRequestDto withExercise(UnaryOperator<RoutineEditExerciseDto> change) {
        return new RoutineUpdateRequestDto("A", READ_AT, List.of(change.apply(exercise())));
    }

    private static RoutineEditSetDto set(
            String type,
            Double kg,
            Integer reps,
            Integer from,
            Integer to,
            Integer meters,
            Integer seconds,
            Double custom) {
        return new RoutineEditSetDto(type, kg, reps, from, to, meters, seconds, custom);
    }

    private static void refused(RoutineUpdateRequestDto request, String message) {
        assertThatThrownBy(() -> RoutineRequestValidator.check(request, KNOWN))
                .isInstanceOf(InvalidRequestException.class)
                .hasMessageContaining(message);
    }

    @Test
    void aNormalRoutineIsAccepted() {
        assertThatCode(() -> RoutineRequestValidator.check(request(), KNOWN)).doesNotThrowAnyException();
    }

    @Test
    void titleMustBeThereAndNotTooLong() {
        refused(new RoutineUpdateRequestDto(null, READ_AT, request().exercises()), "bisogno di un nome");
        refused(new RoutineUpdateRequestDto("  ", READ_AT, request().exercises()), "bisogno di un nome");
        refused(new RoutineUpdateRequestDto("x".repeat(121), READ_AT, request().exercises()), "troppo lungo");
        assertThatCode(() -> RoutineRequestValidator.check(
                        new RoutineUpdateRequestDto(
                                "x".repeat(120), READ_AT, request().exercises()),
                        KNOWN))
                .doesNotThrowAnyException();
    }

    @Test
    void theVersionTheUserReadMustBeGiven() {
        refused(new RoutineUpdateRequestDto("A", null, request().exercises()), "ricarica la scheda");
    }

    @Test
    void aNewRoutineNeedsNoVersionButIsCheckedLikeAnyOther() {
        RoutineUpdateRequestDto noVersion = new RoutineUpdateRequestDto("Nuova", null, List.of(exercise()));

        RoutineRequestValidator.checkNew(noVersion, KNOWN);

        assertThatThrownBy(() -> RoutineRequestValidator.check(noVersion, KNOWN))
                .isInstanceOf(InvalidRequestException.class);
        assertThatThrownBy(() -> RoutineRequestValidator.checkNew(
                        new RoutineUpdateRequestDto(" ", null, List.of(exercise())), KNOWN))
                .hasMessage("La scheda ha bisogno di un nome.");
        assertThatThrownBy(() ->
                        RoutineRequestValidator.checkNew(new RoutineUpdateRequestDto("Nuova", null, List.of()), KNOWN))
                .hasMessageContaining("da 1 a");
        assertThatThrownBy(() -> RoutineRequestValidator.checkNew(
                        new RoutineUpdateRequestDto(
                                "Nuova",
                                null,
                                List.of(new RoutineEditExerciseDto(
                                        "tmpl-nope", "X", null, 90, List.of(), List.of(set())))),
                        KNOWN))
                .hasMessageContaining("Esercizio 1: esercizio sconosciuto");
    }

    @Test
    void aRoutineHasOneToThirtyExercises() {
        refused(new RoutineUpdateRequestDto("A", READ_AT, List.of()), "da 1 a 30 esercizi");
        refused(new RoutineUpdateRequestDto("A", READ_AT, Collections.nCopies(31, exercise())), "da 1 a 30 esercizi");
        assertThatCode(() -> RoutineRequestValidator.check(
                        new RoutineUpdateRequestDto("A", READ_AT, Collections.nCopies(30, exercise())), KNOWN))
                .doesNotThrowAnyException();
    }

    @Test
    void onlyKnownExercisesAreAllowedAndTheMessageSaysWhich() {
        refused(
                new RoutineUpdateRequestDto(
                        "A",
                        READ_AT,
                        List.of(
                                exercise(),
                                withExercise(e -> new RoutineEditExerciseDto(
                                                "tmpl-unknown", "x", null, null, List.of(), e.sets()))
                                        .exercises()
                                        .get(0))),
                "Esercizio 2: esercizio sconosciuto");
        refused(
                withExercise(e -> new RoutineEditExerciseDto(null, "x", null, null, List.of(), e.sets())),
                "esercizio sconosciuto");
    }

    @Test
    void restAndSupersetHaveLimits() {
        for (int rest : new int[] {-1, 3601}) {
            refused(
                    withExercise(e -> new RoutineEditExerciseDto(e.templateId(), "x", null, rest, e.notes(), e.sets())),
                    "recupero");
        }
        for (int superset : new int[] {-1, 31}) {
            refused(
                    withExercise(
                            e -> new RoutineEditExerciseDto(e.templateId(), "x", superset, 60, e.notes(), e.sets())),
                    "superserie");
        }
        assertThatCode(() -> RoutineRequestValidator.check(
                        withExercise(
                                e -> new RoutineEditExerciseDto(e.templateId(), "x", 30, 3600, e.notes(), e.sets())),
                        KNOWN))
                .doesNotThrowAnyException();
        assertThatCode(() -> RoutineRequestValidator.check(
                        withExercise(e -> new RoutineEditExerciseDto(e.templateId(), "x", 0, 0, e.notes(), e.sets())),
                        KNOWN))
                .doesNotThrowAnyException();
    }

    @Test
    void notesAreBoundedAndNeverBlank() {
        refused(
                withExercise(e -> new RoutineEditExerciseDto(
                        e.templateId(), "x", null, 60, Collections.nCopies(6, "n"), e.sets())),
                "al massimo 5 note");
        refused(
                withExercise(e -> new RoutineEditExerciseDto(e.templateId(), "x", null, 60, List.of(" "), e.sets())),
                "ogni nota");
        refused(
                withExercise(e -> new RoutineEditExerciseDto(
                        e.templateId(), "x", null, 60, List.of("x".repeat(10_001)), e.sets())),
                "ogni nota");
        assertThatCode(() -> RoutineRequestValidator.check(
                        withExercise(e -> new RoutineEditExerciseDto(
                                e.templateId(), "x", null, 60, Collections.nCopies(5, "x".repeat(10_000)), e.sets())),
                        KNOWN))
                .doesNotThrowAnyException();
    }

    @Test
    void anExerciseHasOneToThirtySets() {
        refused(
                withExercise(e -> new RoutineEditExerciseDto(e.templateId(), "x", null, 60, e.notes(), List.of())),
                "da 1 a 30 serie");
        refused(
                withExercise(e -> new RoutineEditExerciseDto(
                        e.templateId(), "x", null, 60, e.notes(), Collections.nCopies(31, set()))),
                "da 1 a 30 serie");
        assertThatCode(() -> RoutineRequestValidator.check(
                        withExercise(e -> new RoutineEditExerciseDto(
                                e.templateId(), "x", null, 60, e.notes(), Collections.nCopies(30, set()))),
                        KNOWN))
                .doesNotThrowAnyException();
    }

    @Test
    void setTypeMustBeOneHevyKnows() {
        for (String type : new String[] {"warmup", "normal", "failure", "dropset"}) {
            assertThatCode(() -> RoutineRequestValidator.check(
                            withSet(s -> set(type, 50.0, 5, null, null, null, null, null)), KNOWN))
                    .doesNotThrowAnyException();
        }
        refused(
                withSet(s -> set("huge", 50.0, 5, null, null, null, null, null)),
                "Esercizio 1, serie 1: tipo di serie");
        refused(withSet(s -> set(null, 50.0, 5, null, null, null, null, null)), "tipo di serie");
    }

    @Test
    void setNumbersHaveLimitsAtBothEnds() {
        refused(withSet(s -> set("normal", -0.5, 5, null, null, null, null, null)), "peso");
        refused(withSet(s -> set("normal", 1000.5, 5, null, null, null, null, null)), "peso");
        refused(withSet(s -> set("normal", Double.NaN, 5, null, null, null, null, null)), "peso");
        refused(withSet(s -> set("normal", 50.0, -1, null, null, null, null, null)), "ripetizioni vanno");
        refused(withSet(s -> set("normal", 50.0, 1001, null, null, null, null, null)), "ripetizioni vanno");
        refused(withSet(s -> set("normal", null, null, -1, 8, null, null, null)), "intervallo");
        refused(withSet(s -> set("normal", null, null, 6, 1001, null, null, null)), "intervallo");
        refused(withSet(s -> set("normal", null, null, 6, -1, null, null, null)), "intervallo");
        refused(withSet(s -> set("normal", null, null, null, null, -1, null, null)), "distanza");
        refused(withSet(s -> set("normal", null, null, null, null, 1_000_001, null, null)), "distanza");
        refused(withSet(s -> set("normal", null, null, null, null, null, -1, null)), "durata");
        refused(withSet(s -> set("normal", null, null, null, null, null, 86_401, null)), "durata");
        refused(withSet(s -> set("normal", null, null, null, null, null, null, -1.0)), "valore personalizzato");
        refused(withSet(s -> set("normal", null, null, null, null, null, null, 100_001.0)), "valore personalizzato");
    }

    @Test
    void theLimitsThemselvesAreAccepted() {
        assertThatCode(() -> RoutineRequestValidator.check(
                        withSet(s -> set("normal", 0.0, 0, 0, 1000, 1_000_000, 86_400, 100_000.0)), KNOWN))
                .doesNotThrowAnyException();
        assertThatCode(() -> RoutineRequestValidator.check(
                        withSet(s -> set("normal", 1000.0, 1000, 8, 8, 0, 0, 0.0)), KNOWN))
                .doesNotThrowAnyException();
    }

    @Test
    void aRepRangeCannotRunBackwards() {
        refused(withSet(s -> set("normal", null, null, 10, 8, null, null, null)), "l'inizio supera la fine");
        assertThatCode(() -> RoutineRequestValidator.check(
                        withSet(s -> set("normal", null, null, 8, 8, null, null, null)), KNOWN))
                .doesNotThrowAnyException();
    }

    @Test
    void emptyListsAreTreatedAsNoNotesAndNoSets() {
        assertThat(new RoutineEditExerciseDto("t", "x", null, null, null, null).notes())
                .isEmpty();
        assertThat(new RoutineEditExerciseDto("t", "x", null, null, null, null).sets())
                .isEmpty();
        assertThat(new RoutineUpdateRequestDto("A", READ_AT, null).exercises()).isEmpty();
    }
}
