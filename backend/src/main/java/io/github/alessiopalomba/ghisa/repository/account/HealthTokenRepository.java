package io.github.alessiopalomba.ghisa.repository.account;

import io.github.alessiopalomba.ghisa.model.account.HealthToken;
import io.github.alessiopalomba.ghisa.repository.LockingRepository;
import java.util.Optional;
import java.util.UUID;

public interface HealthTokenRepository extends LockingRepository<HealthToken, UUID> {

    Optional<HealthToken> findByTokenHash(String tokenHash);
}
