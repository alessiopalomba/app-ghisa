package io.github.alessiopalomba.ghisa.service.plan;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.AthleteProfileDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.ProgramDayDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.StarterProgramDto;
import io.github.alessiopalomba.ghisa.service.exercises.ExerciseLibrary;
import io.github.alessiopalomba.ghisa.service.profile.InjuryService;
import io.github.alessiopalomba.ghisa.service.profile.ProfileService;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

/** The rules of the starter programme (ADR 0043) over the real catalogue. */
class StarterProgramServiceTests {

    private static final ExerciseLibrary LIBRARY = new ExerciseLibrary();
    private static final Map<String, ExerciseTemplateDto> CATALOG =
            LIBRARY.templates().stream().collect(Collectors.toMap(ExerciseTemplateDto::id, Function.identity()));

    private final ProfileService profiles = mock(ProfileService.class);
    private final StarterProgramService service =
            new StarterProgramService(profiles, mock(InjuryService.class), LIBRARY);

    private StarterProgramDto propose(Integer days, Integer minutes, String equipment, List<Integer> weekdays) {
        when(profiles.get())
                .thenReturn(new AthleteProfileDto(
                        null, null, null, null, null, days, minutes, equipment, null, null, weekdays, null, null, null,
                        null, null));
        return service.propose();
    }

    @Test
    void everyExerciseNamedByTheRulesIsInTheCatalogue() {
        assertThat(Arrays.stream(StarterSlot.values()).flatMap(s -> s.exerciseIds.stream()))
                .allMatch(CATALOG::containsKey);
    }

    @Test
    void onlyWhatCanBeDoneWithTheEquipmentIsProposedAndNoDayIsThin() {
        Map<String, List<String>> allowed = Map.of(
                "Palestra completa", List.of("none", "machine", "dumbbell", "barbell"),
                "Manubri", List.of("none", "dumbbell"),
                "Bilanciere, panca", List.of("none", "barbell"),
                "Elastici", List.of("none", "resistance_band"),
                "Corpo libero", List.of("none"),
                "", List.of("none"));
        for (var equipment : allowed.entrySet()) {
            for (int days = 2; days <= 4; days++) {
                StarterProgramDto program = propose(days, 60, equipment.getKey(), null);

                assertThat(program.days()).hasSize(days);
                for (ProgramDayDto day : program.days()) {
                    assertThat(day.exercises())
                            .as("%s, %d days, %s", equipment.getKey(), days, day.name())
                            .hasSizeGreaterThanOrEqualTo(3)
                            .extracting(RoutineEditExerciseDto::templateId)
                            .doesNotHaveDuplicates()
                            .allSatisfy(id -> assertThat(equipment.getValue())
                                    .contains(CATALOG.get(id).equipment()));
                }
            }
        }
    }

    @Test
    void ownWordsNeverAddEquipment() {
        for (String saved : List.of(
                "Corpo libero, non ho la palestra e niente manubri",
                "non ho il bilanciere",
                "Corpo libero, niente attrezzi, manubri",
                "Ho lasciato la palestra completa")) {
            assertThat(propose(2, 60, saved, null).days())
                    .flatExtracting(ProgramDayDto::exercises)
                    .as(saved)
                    .extracting(e -> CATALOG.get(e.templateId()).equipment())
                    .containsOnly("none");
        }
        assertThat(propose(2, 60, "Manubri, niente palestra", null).days())
                .flatExtracting(ProgramDayDto::exercises)
                .extracting(e -> CATALOG.get(e.templateId()).equipment())
                .containsOnly("none", "dumbbell");
    }

    @Test
    void daysStayBetweenTwoAndFour() {
        assertThat(propose(1, null, null, null).days()).hasSize(2);
        assertThat(propose(6, null, null, null).days()).hasSize(4);
        assertThat(propose(null, null, null, List.of(1, 3)).days()).hasSize(2);
        assertThat(propose(null, null, null, List.of()).days()).hasSize(3);
    }

    @Test
    void aShortSessionHasFewerExercisesAndSets() {
        var full = propose(3, 60, "Palestra completa", null).days().getFirst().exercises();
        var medium = propose(3, 45, "Palestra completa", null).days().getFirst().exercises();
        var brief = propose(3, 30, "Palestra completa", null).days().getFirst().exercises();

        assertThat(full).hasSize(5).allSatisfy(e -> assertThat(e.sets()).hasSizeBetween(3, 3));
        assertThat(medium).hasSize(5).allSatisfy(e -> assertThat(e.sets()).hasSize(2));
        assertThat(brief).hasSize(4);
        assertThat(full.getFirst().restSeconds()).isEqualTo(120);
        assertThat(full.getFirst().sets().getFirst().repRangeStart()).isEqualTo(8);
        assertThat(full.getFirst().sets().getFirst().repRangeEnd()).isEqualTo(12);
        assertThat(Stream.of(full.getLast()).map(e -> e.sets().getFirst().durationSeconds()))
                .containsExactly(30);
    }
}
