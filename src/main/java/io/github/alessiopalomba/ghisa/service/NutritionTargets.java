package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.model.GoalType;
import io.github.alessiopalomba.ghisa.model.Sex;
import io.github.alessiopalomba.ghisa.model.dto.AthleteProfileDto;
import io.github.alessiopalomba.ghisa.model.dto.NutritionGoalDto;
import io.github.alessiopalomba.ghisa.model.dto.NutritionGoalViewDto;
import io.github.alessiopalomba.ghisa.model.dto.NutritionTargetsDto;
import java.util.ArrayList;
import java.util.List;

/** General estimates of the daily targets (ADR 0030): Mifflin-St Jeor times activity, then fixed rules. */
final class NutritionTargets {

    static final int MIN_KCAL = 1200;
    private static final double CUT = 0.85;
    private static final double BULK = 1.10;
    private static final double PROTEIN_G_PER_KG = 1.8;
    private static final double FAT_G_PER_KG = 0.8;
    private static final int ADULT_AGE = 18;
    private static final double MIN_BMI_FOR_CUT = 18.5;

    private NutritionTargets() {
    }

    /** {@code goal} is null when nothing was saved, {@code weightKg} when no weight is known. */
    static NutritionGoalViewDto of(NutritionGoalDto goal, AthleteProfileDto profile, Double weightKg, int year) {
        if (goal != null && goal.manualKcal() != null && goal.manualProtein() != null && goal.manualFat() != null
                && goal.manualCarbs() != null) {
            return new NutritionGoalViewDto(goal, new NutritionTargetsDto(goal.manualKcal(), goal.manualProtein(),
                    goal.manualFat(), goal.manualCarbs()), List.of(), List.of());
        }
        List<String> missing = new ArrayList<>();
        if (goal == null) {
            missing.add("goal");
            missing.add("activityFactor");
        }
        if (weightKg == null) {
            missing.add("weightKg");
        }
        // The formula has a constant for men and one for women only.
        if (profile.sex() == null || profile.sex() == Sex.OTHER) {
            missing.add("sex");
        }
        if (profile.birthYear() == null) {
            missing.add("birthYear");
        }
        if (profile.heightCm() == null) {
            missing.add("heightCm");
        }
        List<String> notes = new ArrayList<>();
        NutritionTargetsDto targets = missing.isEmpty() ? compute(goal, profile, weightKg, year, notes) : null;
        return new NutritionGoalViewDto(goal, targets, missing, notes);
    }

    private static NutritionTargetsDto compute(NutritionGoalDto goal, AthleteProfileDto profile, double weightKg,
            int year, List<String> notes) {
        int age = year - profile.birthYear();
        double bmr = 10 * weightKg + 6.25 * profile.heightCm() - 5 * age + (profile.sex() == Sex.MALE ? 5 : -161);
        // Only the birth year is known: in the year of the 18th birthday the person may still be 17.
        boolean minor = goal.goal() == GoalType.CUT && age <= ADULT_AGE;
        double metres = profile.heightCm() / 100.0;
        boolean underweight = goal.goal() == GoalType.CUT && weightKg / (metres * metres) < MIN_BMI_FOR_CUT;
        boolean noCut = minor || underweight;
        double factor = goal.goal() == GoalType.BULK ? BULK : goal.goal() == GoalType.CUT && !noCut ? CUT : 1;
        long wanted = Math.round(bmr * goal.activityFactor() * factor);
        int floor = (int) Math.max(Math.ceil(bmr), MIN_KCAL);
        int kcal = manualOr(goal.manualKcal(), Math.max(wanted, floor));
        if (goal.manualKcal() == null) {
            if (underweight) {
                notes.add("Nessun deficit: con un indice di massa corporea sotto 18,5 le calorie restano di mantenimento.");
            }
            if (minor) {
                notes.add("Nessun deficit: fino ai 18 anni le calorie restano quelle di mantenimento.");
            }
            if (wanted < floor) {
                notes.add("Calorie alzate al minimo: mai sotto il metabolismo basale né sotto " + MIN_KCAL + " kcal.");
            }
        }
        int protein = manualOr(goal.manualProtein(), Math.round(PROTEIN_G_PER_KG * weightKg));
        int fat = manualOr(goal.manualFat(), Math.round(FAT_G_PER_KG * weightKg));
        // Very heavy people: the computed protein and fat shrink together to fit; manual values stay as written.
        int room = kcal - 4 * manualOr(goal.manualCarbs(), 0) - 4 * manualOr(goal.manualProtein(), 0)
                - 9 * manualOr(goal.manualFat(), 0);
        int computed = (goal.manualProtein() == null ? 4 * protein : 0) + (goal.manualFat() == null ? 9 * fat : 0);
        if (computed > Math.max(0, room)) {
            double share = (double) Math.max(0, room) / computed;
            protein = manualOr(goal.manualProtein(), (long) (protein * share));
            fat = manualOr(goal.manualFat(), (long) (fat * share));
            notes.add("Proteine e grassi ridotti per non superare le calorie del giorno.");
        }
        int carbs = manualOr(goal.manualCarbs(), Math.max(0, (kcal - 4 * protein - 9 * fat) / 4));
        return new NutritionTargetsDto(kcal, protein, fat, carbs);
    }

    private static int manualOr(Integer manual, long computed) {
        return manual != null ? manual : (int) computed;
    }
}
