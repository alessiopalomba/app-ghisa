package io.github.alessiopalomba.ghisa.service.hevy;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.service.exercises.ExerciseLibrary;
import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;

class HevyLinksTests {

    @Test
    void everyLinkPointsToAnExerciseOfTheCatalogue() {
        Set<String> catalogue = new ExerciseLibrary()
                .templates().stream().map(ExerciseTemplateDto::id).collect(Collectors.toSet());

        assertThat(HevyLinks.table()).hasSizeBetween(60, 110);
        assertThat(catalogue).containsAll(HevyLinks.table().values());
    }

    @Test
    void oneFunctionBringsAHevyIdToGhisaAndLeavesTheOthersAlone() {
        assertThat(HevyLinks.ghisaId("79D0BB3A")).isEqualTo("gx-barbell-bench-press");
        assertThat(HevyLinks.ghisaId("gx-barbell-squat")).isEqualTo("gx-barbell-squat");
        assertThat(HevyLinks.ghisaId("2f8d3067-0000-4000-8000-000000000000"))
                .isEqualTo("2f8d3067-0000-4000-8000-000000000000");
        // Hevy's close grip is usually the neutral triangle, Ghisa's is the narrow pronated one: not the same.
        assertThat(HevyLinks.ghisaId("4E5257DE")).isEqualTo("4E5257DE");
        assertThat(HevyLinks.ghisaId(null)).isNull();
    }
}
