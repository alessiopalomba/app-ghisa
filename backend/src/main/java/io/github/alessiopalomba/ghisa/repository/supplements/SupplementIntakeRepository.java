package io.github.alessiopalomba.ghisa.repository.supplements;

import io.github.alessiopalomba.ghisa.model.supplements.SupplementIntake;
import io.github.alessiopalomba.ghisa.model.supplements.SupplementIntakeId;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SupplementIntakeRepository extends JpaRepository<SupplementIntake, SupplementIntakeId> {

    List<SupplementIntake> findByIdUserIdAndIdDate(UUID userId, LocalDate date);

    List<SupplementIntake> findByIdUserIdAndIdDateBetween(UUID userId, LocalDate from, LocalDate to);

    List<SupplementIntake> findByIdUserIdOrderByIdDateAscIdSupplementIdAsc(UUID userId);
}
