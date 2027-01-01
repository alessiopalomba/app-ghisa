package io.github.alessiopalomba.ghisa.repository.today;

import io.github.alessiopalomba.ghisa.model.today.DailyCheck;
import io.github.alessiopalomba.ghisa.model.today.DailyCheckId;
import io.github.alessiopalomba.ghisa.repository.LockingRepository;
import java.util.List;
import java.util.UUID;

public interface DailyCheckRepository extends LockingRepository<DailyCheck, DailyCheckId> {

    List<DailyCheck> findTop7ByIdUserIdOrderByIdDateDesc(UUID userId);
}
