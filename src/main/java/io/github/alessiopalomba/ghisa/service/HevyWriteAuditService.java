package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.model.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.HevyWriteAudit;
import io.github.alessiopalomba.ghisa.repository.HevyWriteAuditRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Keeps the log of changes sent to Hevy (ADR 0018). {@link #begin} saves what Hevy had and what we are about to
 * send, in its own transaction, so the row exists even if the request then fails; {@link #complete} marks that
 * Hevy accepted it.
 */
@Service
public class HevyWriteAuditService {

    private final HevyWriteAuditRepository audits;
    private final Clock clock;
    private final UUID userId;

    public HevyWriteAuditService(HevyWriteAuditRepository audits, Clock clock, GhisaProperties properties) {
        this.audits = audits;
        this.clock = clock;
        this.userId = properties.userId();
    }

    @Transactional
    public UUID begin(HevyResourceKind kind, String resourceId, String previousPayload, String sentPayload,
            Instant hevyUpdatedBefore) {
        return audits.save(new HevyWriteAudit(userId, kind, resourceId, clock.instant(), previousPayload, sentPayload,
                hevyUpdatedBefore)).id();
    }

    @Transactional
    public void complete(UUID auditId, Instant hevyUpdatedAfter) {
        audits.findById(auditId).ifPresent(audit -> audit.complete(clock.instant(), hevyUpdatedAfter));
    }
}
