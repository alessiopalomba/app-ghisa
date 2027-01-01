package io.github.alessiopalomba.ghisa.model.nutrition;

import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionGoalDto;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

/** A user's nutrition goal (table {@code nutrition_goal}, ADR 0030). */
@Entity
@Table(name = "nutrition_goal")
public class NutritionGoal {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private GoalType goal;

    @Column(name = "activity_factor", nullable = false)
    private Double activityFactor;

    @Column(name = "manual_kcal")
    private Integer manualKcal;

    @Column(name = "manual_protein")
    private Integer manualProtein;

    @Column(name = "manual_fat")
    private Integer manualFat;

    @Column(name = "manual_carbs")
    private Integer manualCarbs;

    @Column(name = "weight_kg")
    private Double weightKg;

    /** For JPA only. */
    protected NutritionGoal() {}

    public NutritionGoal(UUID userId) {
        this.userId = userId;
    }

    public void apply(NutritionGoalDto input) {
        goal = input.goal();
        activityFactor = input.activityFactor();
        manualKcal = input.manualKcal();
        manualProtein = input.manualProtein();
        manualFat = input.manualFat();
        manualCarbs = input.manualCarbs();
        weightKg = input.weightKg();
    }

    public NutritionGoalDto toDto() {
        return new NutritionGoalDto(goal, activityFactor, manualKcal, manualProtein, manualFat, manualCarbs, weightKg);
    }
}
