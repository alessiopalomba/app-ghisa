package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.UserRole;
import io.github.alessiopalomba.ghisa.repository.AppUserRepository;
import io.github.alessiopalomba.ghisa.repository.UserDataRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Deletes the account of who is asking, with everything they own (ADR 0021, addendum). */
@Service
public class AccountService {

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
        data.deleteEverythingOf(id);
    }
}
