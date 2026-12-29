package io.github.alessiopalomba.ghisa.repository;

import io.github.alessiopalomba.ghisa.model.NutritionGoal;
import java.util.UUID;

public interface NutritionGoalRepository extends LockingRepository<NutritionGoal, UUID> {
}
