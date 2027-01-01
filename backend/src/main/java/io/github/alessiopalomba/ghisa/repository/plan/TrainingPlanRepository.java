package io.github.alessiopalomba.ghisa.repository.plan;

import io.github.alessiopalomba.ghisa.model.plan.PlanStatus;
import io.github.alessiopalomba.ghisa.model.plan.TrainingPlan;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** Database access to the user's plans. */
public interface TrainingPlanRepository extends JpaRepository<TrainingPlan, UUID> {

    List<TrainingPlan> findByUserIdAndStatus(UUID userId, PlanStatus status);

    Optional<TrainingPlan> findByIdAndUserId(UUID id, UUID userId);
}
