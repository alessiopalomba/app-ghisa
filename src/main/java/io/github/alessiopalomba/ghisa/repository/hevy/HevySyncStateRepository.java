package io.github.alessiopalomba.ghisa.repository.hevy;

import io.github.alessiopalomba.ghisa.model.hevy.HevySyncState;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** Table {@code hevy_sync_state}, one row per user. */
public interface HevySyncStateRepository extends JpaRepository<HevySyncState, UUID> {}
