package io.github.alessiopalomba.ghisa.repository;

import io.github.alessiopalomba.ghisa.model.PlanPhase;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** Database access to the phases of the user's plans. */
public interface PlanPhaseRepository extends JpaRepository<PlanPhase, UUID> {

    List<PlanPhase> findByPlanIdAndUserIdOrderByPositionAsc(UUID planId, UUID userId);

    Optional<PlanPhase> findByIdAndPlanIdAndUserId(UUID id, UUID planId, UUID userId);
}
