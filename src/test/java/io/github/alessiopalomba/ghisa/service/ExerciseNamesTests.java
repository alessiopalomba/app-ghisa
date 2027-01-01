package io.github.alessiopalomba.ghisa.service;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.model.dto.ExerciseTemplateDto;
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
        "Romanian Deadlift (Dumbbell), deficit-dumbbell-romanian-deadlift",
        "Lateral Raise (Machine), machine-lateral-raise",
    })
    void findsTitlesAliasesAndHevyNames(String name, String slug) {
        ExerciseTemplateDto found = ExerciseNames.find(index, name);

        assertThat(found).isNotNull();
        if (!name.startsWith("Romanian")) {
            assertThat(found.id()).isEqualTo("gx-" + slug);
        } else {
            assertThat(found.equipment()).isEqualTo("dumbbell");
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
