package io.github.alessiopalomba.ghisa.service.nutrition;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionGoalDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionGoalViewDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionTargetsDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.AthleteProfileDto;
import io.github.alessiopalomba.ghisa.model.nutrition.GoalType;
import io.github.alessiopalomba.ghisa.model.profile.Sex;
import org.junit.jupiter.api.Test;

/** Invented people. */
class NutritionTargetsTests {

    private static final int YEAR = 2026;

    private static AthleteProfileDto profile(Sex sex, Integer birthYear, Integer height) {
        return new AthleteProfileDto(
                null, birthYear, sex, height, null, null, null, null, null, null, null, null, null, null, null, null);
    }

    private static NutritionGoalDto goal(GoalType type) {
        return new NutritionGoalDto(type, 1.5, null, null, null, null, null);
    }

    /** 80 kg, 180 cm, 30 years, man: BMR 800 + 1125 - 150 + 5 = 1780; times 1.5 = 2670. */
    private static NutritionTargetsDto man(GoalType type) {
        return NutritionTargets.of(goal(type), profile(Sex.MALE, 1996, 180), 80.0, YEAR)
                .targets();
    }

    @Test
    void computesTheThreeGoals() {
        assertThat(man(GoalType.MAINTAIN)).isEqualTo(new NutritionTargetsDto(2670, 144, 64, 379));
        assertThat(man(GoalType.CUT).kcal()).isEqualTo(2270);
        assertThat(man(GoalType.BULK).kcal()).isEqualTo(2937);
    }

    @Test
    void womenHaveTheirOwnConstant() {
        // 600 + 1031.25 - 150 - 161 = 1320.25, times 1.5.
        assertThat(NutritionTargets.of(goal(GoalType.MAINTAIN), profile(Sex.FEMALE, 1996, 165), 60.0, YEAR)
                        .targets()
                        .kcal())
                .isEqualTo(1980);
    }

    @Test
    void neverProposesBelow1200() {
        // 450 + 937.5 - 400 - 161 = 826.5 BMR; a cut at 1.2 would be 843.
        NutritionGoalDto low = new NutritionGoalDto(GoalType.CUT, 1.2, null, null, null, null, null);
        assertThat(NutritionTargets.of(low, profile(Sex.FEMALE, 1946, 150), 45.0, YEAR)
                        .targets()
                        .kcal())
                .isEqualTo(1200);
    }

    @Test
    void noDeficitUnderEighteenEvenWhenTheAgeIsUncertain() {
        for (int birthYear : new int[] {YEAR - 16, YEAR - 18}) {
            AthleteProfileDto young = profile(Sex.MALE, birthYear, 180);
            assertThat(NutritionTargets.of(goal(GoalType.CUT), young, 70.0, YEAR)
                            .targets())
                    .isEqualTo(NutritionTargets.of(goal(GoalType.MAINTAIN), young, 70.0, YEAR)
                            .targets());
        }
    }

    @Test
    void explainsWhenTheCutIsNotAppliedOrTheFloorRaisesTheValue() {
        AthleteProfileDto young = profile(Sex.MALE, YEAR - 16, 180);
        assertThat(NutritionTargets.of(goal(GoalType.CUT), young, 70.0, YEAR).notes())
                .singleElement()
                .asString()
                .contains("deficit");
        NutritionGoalDto low = new NutritionGoalDto(GoalType.CUT, 1.2, null, null, null, null, null);
        assertThat(NutritionTargets.of(low, profile(Sex.FEMALE, 1946, 150), 45.0, YEAR)
                        .notes())
                .singleElement()
                .asString()
                .contains("1200");
        assertThat(NutritionTargets.of(goal(GoalType.CUT), profile(Sex.MALE, 1996, 180), 80.0, YEAR)
                        .notes())
                .isEmpty();
    }

    @Test
    void warnsAboutTheCutAlsoWithManualCalories() {
        AthleteProfileDto young = profile(Sex.MALE, YEAR - 16, 180);
        NutritionGoalDto manual = new NutritionGoalDto(GoalType.CUT, 1.5, 1800, null, null, null, null);
        NutritionGoalViewDto view = NutritionTargets.of(manual, young, 70.0, YEAR);
        assertThat(view.targets().kcal()).isEqualTo(1800);
        assertThat(view.notes()).singleElement().asString().contains("18 anni", "a mano");

        // All four manual values: sex is not needed for the warning.
        NutritionGoalDto all = new NutritionGoalDto(GoalType.CUT, 1.5, 1800, 130, 50, 207, null);
        assertThat(NutritionTargets.of(all, profile(null, 1996, 180), 55.0, YEAR)
                        .notes())
                .singleElement()
                .asString()
                .contains("18,5", "a mano");
        assertThat(NutritionTargets.of(all, AthleteProfileDto.EMPTY, null, YEAR).notes())
                .isEmpty();
    }

    @Test
    void noDeficitWhenUnderweight() {
        // 18.4 and 18.5 of BMI at 180 cm are 59.6 and 59.94 kg.
        AthleteProfileDto adult = profile(Sex.MALE, 1996, 180);
        NutritionGoalViewDto thin = NutritionTargets.of(goal(GoalType.CUT), adult, 59.6, YEAR);

        assertThat(thin.targets())
                .isEqualTo(NutritionTargets.of(goal(GoalType.MAINTAIN), adult, 59.6, YEAR)
                        .targets());
        assertThat(thin.notes()).singleElement().asString().contains("18,5");
        assertThat(NutritionTargets.of(goal(GoalType.CUT), adult, 60.0, YEAR).notes())
                .isEmpty();
    }

    @Test
    void proteinAndFatNeverExceedTheCalories() {
        NutritionGoalDto heavy = new NutritionGoalDto(GoalType.MAINTAIN, 1.2, null, null, null, null, null);
        NutritionGoalViewDto view = NutritionTargets.of(heavy, profile(Sex.FEMALE, 1946, 150), 200.0, YEAR);
        NutritionTargetsDto t = view.targets();

        assertThat(4 * t.protein() + 9 * t.fat() + 4 * t.carbs()).isLessThanOrEqualTo(t.kcal());
        assertThat(t.protein()).isLessThan(360);
        assertThat(view.notes()).singleElement().asString().contains("ridotti");
    }

    @Test
    void highManualValuesLeaveAMinimumOfProteinAndFat() {
        AthleteProfileDto adult = profile(Sex.MALE, 1996, 180);
        NutritionGoalDto carbs = new NutritionGoalDto(GoalType.MAINTAIN, 1.5, 2000, null, null, 600, null);
        NutritionGoalViewDto view = NutritionTargets.of(carbs, adult, 80.0, YEAR);

        // Half of 144 g and 64 g.
        assertThat(view.targets()).isEqualTo(new NutritionTargetsDto(2000, 72, 32, 600));
        assertThat(view.notes()).singleElement().asString().contains("superano le calorie");

        NutritionGoalDto macros = new NutritionGoalDto(GoalType.MAINTAIN, 1.5, 2000, 400, 100, null, null);
        NutritionGoalViewDto over = NutritionTargets.of(macros, adult, 80.0, YEAR);
        assertThat(over.targets()).isEqualTo(new NutritionTargetsDto(2000, 400, 100, 0));
        assertThat(over.notes()).singleElement().asString().contains("superano le calorie");
    }

    @Test
    void saysWhatIsMissingAndGivesNoNumbers() {
        NutritionGoalViewDto view = NutritionTargets.of(null, profile(Sex.OTHER, null, null), null, YEAR);

        assertThat(view.targets()).isNull();
        assertThat(view.missing())
                .containsExactly("goal", "activityFactor", "weightKg", "sex", "birthYear", "heightCm");
    }

    @Test
    void manualValuesOverrideAndCarbsFollow() {
        NutritionGoalDto partly = new NutritionGoalDto(GoalType.MAINTAIN, 1.5, 2000, 150, null, null, null);
        assertThat(NutritionTargets.of(partly, profile(Sex.MALE, 1996, 180), 80.0, YEAR)
                        .targets())
                .isEqualTo(new NutritionTargetsDto(2000, 150, 64, 206));

        NutritionGoalDto all = new NutritionGoalDto(GoalType.CUT, 1.5, 1800, 130, 50, 207, null);
        NutritionGoalViewDto view = NutritionTargets.of(all, AthleteProfileDto.EMPTY, null, YEAR);
        assertThat(view.targets()).isEqualTo(new NutritionTargetsDto(1800, 130, 50, 207));
        assertThat(view.missing()).isEmpty();
    }
}
