package io.github.alessiopalomba.ghisa.repository;

import io.github.alessiopalomba.ghisa.model.HealthToken;
import java.util.Optional;
import java.util.UUID;

public interface HealthTokenRepository extends LockingRepository<HealthToken, UUID> {

    Optional<HealthToken> findByTokenHash(String tokenHash);
}
