package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.model.AppUser;
import io.github.alessiopalomba.ghisa.model.UserRole;
import io.github.alessiopalomba.ghisa.repository.AppUserRepository;
import java.time.Clock;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Who may log in (ADR 0021): the invited people, matched by a verified Google email and Google's stable id. */
@Service
public class AppUserService {

    private final AppUserRepository users;
    private final Clock clock;

    public AppUserService(AppUserRepository users, Clock clock) {
        this.users = users;
        this.clock = clock;
    }

    /**
     * Makes sure the administrator exists. His id is the one the stored data already belongs to. If a row with that id
     * has another email, the address was changed in the settings: the row follows it and forgets Google's old id.
     */
    @Transactional
    public AppUser ensureAdmin(String email, UUID id) {
        String normalized = AppUser.normalize(email);
        Optional<AppUser> byEmail = users.findByEmail(normalized);
        if (byEmail.isPresent()) {
            return byEmail.get();
        }
        AppUser existing = users.findById(id).orElse(null);
        if (existing != null) {
            existing.changeEmail(normalized);
            return existing;
        }
        return users.save(new AppUser(id, normalized, UserRole.ADMIN, clock.instant()));
    }

    /**
     * The person who just logged in with Google, if the app lets them in: the email must be verified by Google, be on
     * the list, and match the Google id once it is known. Anything else gives nothing, without saying which rule failed.
     */
    @Transactional
    public Optional<AppUser> signIn(String email, String googleSub, boolean emailVerified) {
        String normalized = AppUser.normalize(email);
        if (!emailVerified || normalized.isEmpty() || googleSub == null || googleSub.isBlank()) {
            return Optional.empty();
        }
        AppUser user = users.findByEmail(normalized).orElse(null);
        if (user == null) {
            return Optional.empty();
        }
        if (user.googleSub() == null) {
            if (users.findByGoogleSub(googleSub).isPresent()) {
                return Optional.empty();
            }
            user.bindGoogleSub(googleSub);
        } else if (!user.googleSub().equals(googleSub)) {
            return Optional.empty();
        }
        user.loggedInAt(clock.instant());
        return Optional.of(user);
    }

    @Transactional(readOnly = true)
    public long count() {
        return users.count();
    }
}
