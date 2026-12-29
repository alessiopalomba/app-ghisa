package io.github.alessiopalomba.ghisa.repository;

import io.github.alessiopalomba.ghisa.model.SavedMeal;
import io.github.alessiopalomba.ghisa.model.UserItemId;
import java.util.List;
import java.util.UUID;

public interface SavedMealRepository extends LockingRepository<SavedMeal, UserItemId> {

    List<SavedMeal> findByIdUserIdOrderByNameAscIdIdAsc(UUID userId);
}
