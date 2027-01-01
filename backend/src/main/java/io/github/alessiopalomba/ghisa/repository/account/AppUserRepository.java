package io.github.alessiopalomba.ghisa.repository.account;

import io.github.alessiopalomba.ghisa.model.account.AppUser;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** Database access to the people who may log in. */
public interface AppUserRepository extends JpaRepository<AppUser, UUID> {

    Optional<AppUser> findByEmail(String email);

    Optional<AppUser> findByGoogleSub(String googleSub);
}
