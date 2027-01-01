package io.github.alessiopalomba.ghisa.service.account;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.account.UserRole;
import io.github.alessiopalomba.ghisa.model.dto.account.AccountDataDto;
import io.github.alessiopalomba.ghisa.repository.account.AppUserRepository;
import io.github.alessiopalomba.ghisa.repository.account.UserDataRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/**
 * The account of who is asking: deleting it with everything it owns (ADR 0021, addendum), starting over while keeping it,
 * and downloading all its data (ADR 0034).
 */
@Service
public class AccountService {

    /** What must be typed to start over. */
    static final String CONFIRM_RESET = "CANCELLA";

    private final AppUserRepository users;
    private final UserDataRepository data;
    private final CurrentUser currentUser;
    private final GhisaProperties properties;

    public AccountService(
            AppUserRepository users, UserDataRepository data, CurrentUser currentUser, GhisaProperties properties) {
        this.users = users;
        this.data = data;
        this.currentUser = currentUser;
        this.properties = properties;
    }

    /** All the data goes, account and sign-in stay; the administrator too. Hevy is not touched. */
    @Transactional
    public void reset(String confirm) {
        if (!CONFIRM_RESET.equals(confirm)) {
            throw new InvalidRequestException("Per confermare scrivi " + CONFIRM_RESET);
        }
        data.lockUntilCommit(currentUser.id());
        data.deleteDataOf(currentUser.id());
    }

    @Transactional(readOnly = true)
    public AccountDataDto data() {
        return new AccountDataDto(!data.hasData(currentUser.id()));
    }

    /** One snapshot of everything, not rows of different moments. */
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public String export() {
        return data.exportOf(currentUser.id());
    }

    @Transactional
    public void delete() {
        UUID id = currentUser.id();
        boolean administrator = id.equals(properties.userId())
                || users.findById(id)
                        .filter(user -> user.role() == UserRole.ADMIN)
                        .isPresent();
        if (administrator) {
            throw new InvalidRequestException(
                    "L'account dell'amministratore non si può cancellare: possiede i dati " + "importati da Hevy.");
        }
        data.lockUntilCommit(id);
        data.deleteEverythingOf(id);
    }
}
