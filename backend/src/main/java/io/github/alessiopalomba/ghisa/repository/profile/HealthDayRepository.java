package io.github.alessiopalomba.ghisa.repository.profile;

import io.github.alessiopalomba.ghisa.model.profile.HealthDay;
import io.github.alessiopalomba.ghisa.model.profile.HealthDayId;
import io.github.alessiopalomba.ghisa.repository.LockingRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface HealthDayRepository extends LockingRepository<HealthDay, HealthDayId> {

    List<HealthDay> findByIdUserIdAndSleepMinutesNotNullAndIdDateAfterOrderByIdDateDesc(UUID userId, LocalDate after);

    Optional<HealthDay> findFirstByIdUserIdAndWeightKgNotNullOrderByIdDateDesc(UUID userId);

    List<HealthDay> findByIdUserIdAndWeightKgNotNullOrderByIdDateAsc(UUID userId);
}
