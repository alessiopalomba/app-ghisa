package io.github.alessiopalomba.ghisa.service.exercises;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** The names the coach may use, against the real catalogue. */
class ExerciseNamesTests {

    private static final List<ExerciseTemplateDto> LIBRARY = new ExerciseLibrary().templates();

    private final Map<String, ExerciseTemplateDto> index = ExerciseNames.index(LIBRARY);

    @ParameterizedTest
    @CsvSource({
        "panca piana con bilanciere, barbell-bench-press",
        "Bench Press (Barbell), barbell-bench-press",
        "Barbell Bench Press, barbell-bench-press",
        "Bench Press (Dumbbell), dumbbell-bench-press",
        "Squat (Barbell), barbell-squat",
        "Lat Pulldown (Cable), lat-pulldown",
        "Plank, front-plank",
        "Squat (Bodyweight), bodyweight-squat",
        "Push Up (Bodyweight), push-up",
        "Curl con manubri, dumbbell-curl",
        "Calf Raise, standing-calf-raise-machine",
        "Lateral Raise, dumbbell-lateral-raise",
        "Bicep Curl (Cable), cable-bar-curl",
        "Triceps Pushdown (Cable - Straight Bar), cable-bar-pushdown",
        "Lateral Raise (Machine), machine-lateral-raise",
    })
    void findsTitlesAliasesAndHevyNames(String name, String slug) {
        ExerciseTemplateDto found = ExerciseNames.find(index, name);

        assertThat(found).isNotNull();
        assertThat(found.id()).isEqualTo("gx-" + slug);
    }

    /** Better unknown than another movement or other equipment. */
    @ParameterizedTest
    @CsvSource({
        "Romanian Deadlift (Dumbbell)",
        "Seated Row (Machine)",
        "Hip Thrust (Bodyweight)",
        "Lateral Raise (Trampoline)"
    })
    void leavesUnknownWhatWouldBeAnotherExercise(String name) {
        ExerciseTemplateDto found = ExerciseNames.find(index, name);

        assertThat(found == null || found.equipment().equals("none")).isTrue();
        if (name.startsWith("Romanian") || name.startsWith("Seated")) {
            assertThat(found).isNull();
        }
    }

    @Test
    void neverGivesAnExerciseWithAnotherEquipment() {
        assertThat(ExerciseNames.find(index, "Bench Press (Trampoline)")).isNull();
    }

    @Test
    void leavesOutWhatIsNotSelectableAndPrefersTheUsersOwn() {
        List<ExerciseTemplateDto> templates = new ArrayList<>(LIBRARY);
        templates.add(hevy("old", "Old machine", false, false));
        templates.add(hevy("mine", "Plank", true, true));

        Map<String, ExerciseTemplateDto> all = ExerciseNames.index(templates);

        assertThat(ExerciseNames.find(all, "Old machine")).isNull();
        assertThat(ExerciseNames.find(all, "Plank").id()).isEqualTo("mine");
    }

    private static ExerciseTemplateDto hevy(String id, String title, boolean custom, boolean selectable) {
        return new ExerciseTemplateDto(id, title, "duration", null, List.of(), null, custom, selectable, List.of());
    }
}
