package io.github.alessiopalomba.ghisa.repository;

import io.github.alessiopalomba.ghisa.model.AthleteProfile;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** Database access to the athlete profiles; the id is the user's. */
public interface AthleteProfileRepository extends JpaRepository<AthleteProfile, UUID> {
}
