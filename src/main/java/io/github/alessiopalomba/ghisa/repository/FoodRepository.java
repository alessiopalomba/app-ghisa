package io.github.alessiopalomba.ghisa.repository;

import io.github.alessiopalomba.ghisa.model.Food;
import io.github.alessiopalomba.ghisa.model.UserItemId;
import java.util.List;
import java.util.UUID;

public interface FoodRepository extends LockingRepository<Food, UserItemId> {

    List<Food> findByIdUserIdOrderByNameAscIdIdAsc(UUID userId);
}
