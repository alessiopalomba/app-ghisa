package io.github.alessiopalomba.ghisa.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import io.github.alessiopalomba.ghisa.model.DoseUnit;
import io.github.alessiopalomba.ghisa.model.MealSlot;
import io.github.alessiopalomba.ghisa.model.MealType;
import io.github.alessiopalomba.ghisa.model.dto.MealPrefsDto;
import io.github.alessiopalomba.ghisa.model.dto.MealSuggestionDto;
import io.github.alessiopalomba.ghisa.model.dto.MealTimeDto;
import io.github.alessiopalomba.ghisa.model.dto.SupplementDto;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Window, allergens and answer of the coach at meal times (ADR 0036), with invented data. */
class MealCoachRulesTests {

    private static final ZoneId ROME = ZoneId.of("Europe/Rome");
    private static final List<MealTimeDto> LUNCH = List.of(new MealTimeDto("Pranzo", LocalTime.of(13, 0)));

    @ParameterizedTest
    @CsvSource({
        "2026-06-10T09:59:59Z, false",
        "2026-06-10T10:00:00Z, true",
        "2026-06-10T12:30:00Z, true",
        "2026-06-10T12:30:01Z, false"
    })
    void theWindowGoesFromAnHourBeforeToNinetyMinutesAfter(Instant now, boolean inside) {
        assertThat(MealWindow.at(LUNCH, now, ROME).isPresent()).isEqualTo(inside);
    }

    @Test
    void theWindowCrossesMidnightBothWays() {
        List<MealTimeDto> late = List.of(new MealTimeDto("Spuntino", LocalTime.of(0, 15)));
        assertThat(MealWindow.at(late, Instant.parse("2026-06-10T21:40:00Z"), ROME))
                .contains(new MealSlot("Spuntino", LocalDate.of(2026, 6, 11), LocalTime.of(0, 15)));
        List<MealTimeDto> supper = List.of(new MealTimeDto("Cena", LocalTime.of(23, 30)));
        assertThat(MealWindow.at(supper, Instant.parse("2026-06-10T22:40:00Z"), ROME))
                .contains(new MealSlot("Cena", LocalDate.of(2026, 6, 10), LocalTime.of(23, 30)));
    }

    @Test
    void theClockChangeDoesNotStretchTheWindow() {
        // On 2026-10-25 Rome goes back from 03:00 to 02:00: 03:30 is at 02:30 UTC.
        List<MealTimeDto> meals = List.of(new MealTimeDto("Colazione", LocalTime.of(3, 30)));
        assertThat(MealWindow.at(meals, Instant.parse("2026-10-25T01:29:00Z"), ROME))
                .isEmpty();
        assertThat(MealWindow.at(meals, Instant.parse("2026-10-25T01:30:00Z"), ROME))
                .isPresent();
        // On 2026-03-29 02:30 does not exist: it is read an hour later, and the window is still there.
        List<MealTimeDto> gap = List.of(new MealTimeDto("Spuntino", LocalTime.of(2, 30)));
        assertThat(MealWindow.at(gap, Instant.parse("2026-03-29T01:30:00Z"), ROME))
                .isPresent();
    }

    @Test
    void theNearestMealWins() {
        List<MealTimeDto> meals =
                List.of(new MealTimeDto("Pranzo", LocalTime.of(13, 0)), new MealTimeDto("Frutta", LocalTime.of(14, 0)));
        assertThat(MealWindow.at(meals, Instant.parse("2026-06-10T11:40:00Z"), ROME))
                .map(MealSlot::name)
                .contains("Frutta");
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', textBlock = """
            lattosio | Parmigiano grattugiato | true
            lattosio | Latte senza lattosio | false
            lattosio | Lattuga romana | false
            glutine | Pasta integrale | true
            glutine | Pasta senza glutine | false
            Sono allergico alle uova | Frittata di zucchine | true
            frutta a guscio | Nocciole tostate | true
            frutta a guscio | Frutta fresca | false
            noci, pesce | Filetto di salmone | true
            fragole | Yogurt alla fragola | true
            arachidi | Burro d'arachide | true
            nessuna | Uova e latte | false
            '' | Uova e latte | false
            """)
    void anAllergenIsFoundInADish(String allergies, String ingredient, boolean found) {
        assertThat(MealAllergens.found(allergies, List.of(ingredient))).isEqualTo(found);
    }

    private static final SupplementDto CREATINE = new SupplementDto(
            UUID.fromString("11111111-1111-1111-1111-111111111111"),
            "Creatina\ninventata",
            null,
            5.0,
            DoseUnit.G,
            "a pranzo",
            null,
            true,
            null);

    private static final String DISH = """
            {"name": "Riso e pollo", "ingredients": [{"name": "Riso", "grams": 80}], "steps": ["Cuoci."],
             "kcal": 500, "protein": 35, "carbs": 60, "fat": 10}""";
    private static final String ANSWER =
            "Ecco: {\"main\": " + DISH + ", \"quick\": " + DISH + ", \"supplements\": [1, 1, 2, 0, \"x\"]}";

    @Test
    void onlySupplementsOfTheListSentAreKept() {
        MealSuggestionDto read = MealResponseParser.parse(ANSWER, List.of(CREATINE), "");
        assertThat(read.supplements()).containsExactly(CREATINE.id());
        assertThat(read.main().ingredients()).hasSize(1);
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', textBlock = """
            "kcal": 500 | "kcal": "tante"
            "kcal": 500 | "kcal": -1
            "grams": 80 | "grams": 0
            "steps": ["Cuoci."] | "steps": []
            "name": "Riso e pollo" | "name": " "
            "ingredients": [{"name": "Riso", "grams": 80}] | "ingredients": []
            """)
    void anAnswerOutOfShapeIsRefused(String from, String to) {
        assertThatThrownBy(() -> MealResponseParser.parse(ANSWER.replace(from, to), List.of(), ""))
                .isInstanceOf(ClaudeUnavailableException.class);
    }

    @Test
    void anAnswerWithADeclaredAllergenIsRefused() {
        assertThatThrownBy(() -> MealResponseParser.parse(ANSWER, List.of(), "riso"))
                .hasMessageContaining("allergene");
    }

    @Test
    void thePromptAlwaysCarriesTheAllergiesAndNumbersTheSupplements() {
        String text = MealPrompt.of(
                new MealSlot("Pranzo", LocalDate.of(2026, 6, 10), LocalTime.of(13, 0)),
                LocalTime.of(12, 30),
                new MealPrefsDto("arachidi", "", 20, false),
                null,
                1,
                List.of(),
                List.of(),
                List.of(CREATINE));
        assertThat(text)
                .startsWith("ALLERGIE E INTOLLERANZE: arachidi\n")
                .contains("1. Creatina inventata (a pranzo)")
                .contains("20 minuti")
                .doesNotContain("5.0");
    }

    @Test
    void theCoachReadsAllergiesAndTheMealNameChoosesTheDiaryMeal() {
        assertThat(MealPrefsSection.of(null)).isEmpty();
        assertThat(MealPrefsSection.of(new MealPrefsDto("arachidi", "", 20, false)))
                .contains("Allergie e intolleranze: arachidi")
                .contains("Da evitare: nessuna");
        assertThat(MealCoachService.type("Colazione presto")).isEqualTo(MealType.BREAKFAST);
        assertThat(MealCoachService.type("Cena")).isEqualTo(MealType.DINNER);
        assertThat(MealCoachService.type("Merenda")).isEqualTo(MealType.SNACK);
    }
}
