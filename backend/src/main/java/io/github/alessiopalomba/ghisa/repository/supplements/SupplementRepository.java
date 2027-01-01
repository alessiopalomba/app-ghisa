package io.github.alessiopalomba.ghisa.repository.supplements;

import io.github.alessiopalomba.ghisa.model.UserItemId;
import io.github.alessiopalomba.ghisa.model.supplements.Supplement;
import io.github.alessiopalomba.ghisa.repository.LockingRepository;
import java.util.List;
import java.util.UUID;

public interface SupplementRepository extends LockingRepository<Supplement, UserItemId> {

    List<Supplement> findByIdUserIdOrderByNameAscIdIdAsc(UUID userId);
}
