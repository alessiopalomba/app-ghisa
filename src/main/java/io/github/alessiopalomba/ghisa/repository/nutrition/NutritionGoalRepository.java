package io.github.alessiopalomba.ghisa.repository.nutrition;

import io.github.alessiopalomba.ghisa.model.nutrition.NutritionGoal;
import io.github.alessiopalomba.ghisa.repository.LockingRepository;
import java.util.UUID;

public interface NutritionGoalRepository extends LockingRepository<NutritionGoal, UUID> {}
