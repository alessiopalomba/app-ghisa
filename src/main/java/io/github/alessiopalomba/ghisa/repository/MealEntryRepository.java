package io.github.alessiopalomba.ghisa.repository;

import io.github.alessiopalomba.ghisa.model.MealEntry;
import io.github.alessiopalomba.ghisa.model.UserItemId;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface MealEntryRepository extends LockingRepository<MealEntry, UserItemId> {

    List<MealEntry> findByIdUserIdAndDateOrderByNameAscIdIdAsc(UUID userId, LocalDate date);

    List<MealEntry> findByIdUserIdAndDateBetween(UUID userId, LocalDate from, LocalDate to);

    List<MealEntry> findByIdUserIdOrderByDateAscIdIdAsc(UUID userId);
}
