package io.github.alessiopalomba.ghisa.repository.nutrition;

import io.github.alessiopalomba.ghisa.model.UserItemId;
import io.github.alessiopalomba.ghisa.model.nutrition.SavedMeal;
import io.github.alessiopalomba.ghisa.repository.LockingRepository;
import java.util.List;
import java.util.UUID;

public interface SavedMealRepository extends LockingRepository<SavedMeal, UserItemId> {

    List<SavedMeal> findByIdUserIdOrderByNameAscIdIdAsc(UUID userId);
}
