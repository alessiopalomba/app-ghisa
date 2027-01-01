package io.github.alessiopalomba.ghisa.repository;

import io.github.alessiopalomba.ghisa.model.DailyCheck;
import io.github.alessiopalomba.ghisa.model.DailyCheckId;
import java.util.List;
import java.util.UUID;

public interface DailyCheckRepository extends LockingRepository<DailyCheck, DailyCheckId> {

    List<DailyCheck> findTop7ByIdUserIdOrderByIdDateDesc(UUID userId);
}
