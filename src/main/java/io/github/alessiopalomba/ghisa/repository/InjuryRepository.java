package io.github.alessiopalomba.ghisa.repository;

import io.github.alessiopalomba.ghisa.model.Injury;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** Database access to the user's injuries. */
public interface InjuryRepository extends JpaRepository<Injury, UUID> {

    List<Injury> findByUserIdOrderByStartedOnDescIdAsc(UUID userId);

    Optional<Injury> findByIdAndUserId(UUID id, UUID userId);
}
