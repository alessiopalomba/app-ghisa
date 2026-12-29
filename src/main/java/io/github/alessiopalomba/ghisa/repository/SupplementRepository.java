package io.github.alessiopalomba.ghisa.repository;

import io.github.alessiopalomba.ghisa.model.Supplement;
import io.github.alessiopalomba.ghisa.model.UserItemId;
import java.util.List;
import java.util.UUID;

public interface SupplementRepository extends LockingRepository<Supplement, UserItemId> {

    List<Supplement> findByIdUserIdOrderByNameAscIdIdAsc(UUID userId);
}
