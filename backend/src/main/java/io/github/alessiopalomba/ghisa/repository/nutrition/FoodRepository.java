package io.github.alessiopalomba.ghisa.repository.nutrition;

import io.github.alessiopalomba.ghisa.model.UserItemId;
import io.github.alessiopalomba.ghisa.model.nutrition.Food;
import io.github.alessiopalomba.ghisa.repository.LockingRepository;
import java.util.List;
import java.util.UUID;

public interface FoodRepository extends LockingRepository<Food, UserItemId> {

    List<Food> findByIdUserIdOrderByNameAscIdIdAsc(UUID userId);
}
