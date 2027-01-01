package io.github.alessiopalomba.ghisa.service.exercises;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseGuideDto;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** The generated catalogue: what every other part of the app relies on, and the fields of the common exercises. */
class ExerciseLibraryTests {

    private final ExerciseLibrary library = new ExerciseLibrary();

    private final Map<String, ExerciseTemplateDto> byId =
            library.templates().stream().collect(Collectors.toMap(ExerciseTemplateDto::id, Function.identity()));

    @Test
    void everyExerciseIsSelectableAndHasAStableIdAndAUniqueTitle() {
        assertThat(library.templates()).hasSize(849).allSatisfy(t -> {
            assertThat(t.id()).matches("gx-[a-z0-9-]{1,61}");
            assertThat(t.title()).isNotBlank().hasSizeLessThanOrEqualTo(200);
            assertThat(t.selectable()).isTrue();
            assertThat(t.custom()).isFalse();
        });
        assertThat(library.templates())
                .extracting(t -> t.title().toLowerCase(Locale.ROOT))
                .doesNotHaveDuplicates();
    }

    @Test
    void musclesEquipmentAndKindsAreTheKeysGhisaUses() {
        assertThat(library.templates()).allSatisfy(t -> {
            assertThat(t.primaryMuscleGroup())
                    .isIn(
                            "abdominals",
                            "abductors",
                            "adductors",
                            "biceps",
                            "calves",
                            "cardio",
                            "chest",
                            "forearms",
                            "glutes",
                            "hamstrings",
                            "lats",
                            "lower_back",
                            "neck",
                            "other",
                            "quadriceps",
                            "shoulders",
                            "traps",
                            "triceps",
                            "upper_back");
            assertThat(t.equipment())
                    .isIn(
                            "none",
                            "barbell",
                            "dumbbell",
                            "kettlebell",
                            "machine",
                            "plate",
                            "resistance_band",
                            "suspension",
                            "other");
            assertThat(t.type())
                    .isIn(
                            "weight_reps",
                            "reps_only",
                            "bodyweight_reps",
                            "bodyweight_assisted_reps",
                            "duration",
                            "weight_duration",
                            "distance_duration",
                            "short_distance_weight");
        });
    }

    @ParameterizedTest
    @CsvSource({
        "barbell-bench-press, Panca piana con bilanciere, weight_reps, chest, barbell",
        "barbell-squat, Squat con bilanciere, weight_reps, quadriceps, barbell",
        "barbell-deadlift, Stacco da terra con bilanciere, weight_reps, glutes, barbell",
        "lat-pulldown, Lat machine al petto, weight_reps, lats, machine",
        "machine-leg-press, Leg press, weight_reps, quadriceps, machine",
        "barbell-bent-over-row-overhand, Rematore con bilanciere, weight_reps, upper_back, barbell",
        "barbell-overhead-press, Military press con bilanciere, weight_reps, shoulders, barbell",
        "front-plank, Plank, duration, abdominals, none",
        "pull-ups, Trazioni alla sbarra, bodyweight_reps, lats, none",
        "machine-assisted-pull-up, Trazioni alla sbarra assistite alla macchina, bodyweight_assisted_reps, lats, machine",
        "dumbbell-farmer-carry, Farmer walk con manubri, short_distance_weight, forearms, dumbbell",
        "treadmill-run, Corsa sul tapis roulant, distance_duration, cardio, machine",
        "machine-hip-abduction, Abduzione dell'anca alla macchina, weight_reps, abductors, machine",
    })
    void theCommonExercises(String slug, String title, String type, String muscle, String equipment) {
        assertThat(byId.get("gx-" + slug))
                .extracting(
                        ExerciseTemplateDto::title,
                        ExerciseTemplateDto::type,
                        ExerciseTemplateDto::primaryMuscleGroup,
                        ExerciseTemplateDto::equipment)
                .containsExactly(title, type, muscle, equipment);
    }

    @Test
    void theGuideOfOurOwnExerciseSaysHowToDoItAndWhoWroteIt() {
        ExerciseGuideDto guide = library.guide(byId.get("gx-barbell-bench-press"));

        assertThat(guide.description()).isNotBlank();
        assertThat(guide.instructions()).isNotEmpty();
        assertThat(guide.difficulty()).isIn("beginner", "intermediate", "advanced");
        assertThat(guide.equipment()).containsExactly("barbell");
        assertThat(guide.attribution())
                .contains("MoveKit", "CC BY 4.0", "adattato")
                .doesNotContain("http");
    }

    @Test
    void theGuideOfAnotherExerciseHasOnlyItsEquipment() {
        ExerciseGuideDto guide = library.guide(new ExerciseTemplateDto(
                "abc", "Squat", "weight_reps", "quadriceps", List.of(), "none", false, false, List.of()));

        assertThat(guide.instructions()).isEmpty();
        assertThat(guide.description()).isNull();
        assertThat(guide.equipment()).containsExactly("none");
    }
}
