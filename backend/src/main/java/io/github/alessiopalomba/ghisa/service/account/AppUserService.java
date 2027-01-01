package io.github.alessiopalomba.ghisa.service.account;

import io.github.alessiopalomba.ghisa.config.LimitProperties;
import io.github.alessiopalomba.ghisa.config.SecurityProperties;
import io.github.alessiopalomba.ghisa.model.account.AppUser;
import io.github.alessiopalomba.ghisa.model.account.UserRole;
import io.github.alessiopalomba.ghisa.repository.account.AppUserRepository;
import java.time.Clock;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Who may log in (ADR 0021): a verified Google email, matched with Google's stable id; new people join if signup is open. */
@Service
public class AppUserService {

    private final AppUserRepository users;
    private final Clock clock;

    private final SecurityProperties security;

    private final LimitProperties limits;

    public AppUserService(AppUserRepository users, Clock clock, SecurityProperties security, LimitProperties limits) {
        this.limits = limits;
        this.users = users;
        this.security = security;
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
            if (byEmail.get().role() != UserRole.ADMIN) {
                // Not promoted: the stored data belongs to another id.
                throw new IllegalStateException(
                        "GHISA_ADMIN_EMAIL belongs to an ordinary account. Use another address, "
                                + "or start with the previous one, delete that account from Profilo, then set this address again.");
            }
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
     * The person who just logged in with Google, if the app lets them in: the email must be verified by Google and the
     * Google id must match once known. Someone unknown gets a new USER account if signup is open. Anything else gives
     * nothing, without saying which rule failed.
     */
    @Transactional
    public Optional<AppUser> signIn(String email, String googleSub, boolean emailVerified) {
        String normalized = AppUser.normalize(email);
        if (!emailVerified || normalized.isEmpty() || googleSub == null || googleSub.isBlank()) {
            return Optional.empty();
        }
        AppUser user = users.findByEmail(normalized).orElse(null);
        if (user == null) {
            // A Google id already in use means the address changed at Google: never a second account for one person.
            if (!security.signupOpen()
                    || users.count() >= limits.users()
                    || users.findByGoogleSub(googleSub).isPresent()) {
                return Optional.empty();
            }
            // Two first logins at the same instant: the unique email makes one fail, and trying again works.
            user = users.save(new AppUser(UUID.randomUUID(), normalized, UserRole.USER, clock.instant()));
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
    public boolean exists(UUID id) {
        return users.existsById(id);
    }

    @Transactional(readOnly = true)
    public long count() {
        return users.count();
    }
}
