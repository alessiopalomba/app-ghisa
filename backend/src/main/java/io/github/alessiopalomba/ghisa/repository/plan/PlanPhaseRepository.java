package io.github.alessiopalomba.ghisa.repository.plan;

import io.github.alessiopalomba.ghisa.model.plan.PlanPhase;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

/** Database access to the phases of the user's plans. */
public interface PlanPhaseRepository extends JpaRepository<PlanPhase, UUID> {

    List<PlanPhase> findByPlanIdAndUserIdOrderByPositionAsc(UUID planId, UUID userId);

    /** Every phase of the user, locked like {@link #findForUpdate}. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from PlanPhase p where p.userId = :userId")
    List<PlanPhase> findAllForUpdate(UUID userId);

    /** The same phase, locked until the transaction ends: its routines are one column, written one at a time. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from PlanPhase p where p.id = :id and p.planId = :planId and p.userId = :userId")
    Optional<PlanPhase> findForUpdate(UUID id, UUID planId, UUID userId);
}
