package io.github.alessiopalomba.ghisa.repository;

import io.github.alessiopalomba.ghisa.model.AppUser;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** Database access to the people who may log in. */
public interface AppUserRepository extends JpaRepository<AppUser, UUID> {

    Optional<AppUser> findByEmail(String email);

    Optional<AppUser> findByGoogleSub(String googleSub);
}
