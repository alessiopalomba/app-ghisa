package io.github.alessiopalomba.ghisa.repository.week;

import io.github.alessiopalomba.ghisa.model.week.MorningDay;
import io.github.alessiopalomba.ghisa.model.week.MorningDayId;
import io.github.alessiopalomba.ghisa.repository.LockingRepository;
import java.util.List;
import java.util.UUID;

public interface MorningDayRepository extends LockingRepository<MorningDay, MorningDayId> {

    List<MorningDay> findByIdUserIdOrderByIdDateAsc(UUID userId);
}
