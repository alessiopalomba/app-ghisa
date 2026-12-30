package io.github.alessiopalomba.ghisa.repository;

import io.github.alessiopalomba.ghisa.model.HevyWriteAudit;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** Database access to the log of changes sent to Hevy. */
public interface HevyWriteAuditRepository extends JpaRepository<HevyWriteAudit, UUID> {

    List<HevyWriteAudit> findByUserIdAndResourceKindAndResourceIdOrderByAttemptedAtDesc(
            UUID userId, String resourceKind, String resourceId);
}
