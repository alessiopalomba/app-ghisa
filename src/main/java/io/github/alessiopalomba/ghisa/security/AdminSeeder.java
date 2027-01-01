package io.github.alessiopalomba.ghisa.security;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.config.SecurityProperties;
import io.github.alessiopalomba.ghisa.service.account.AppUserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/** At startup, makes sure the administrator (GHISA_ADMIN_EMAIL) can log in, as the owner of the stored data (ADR 0021). */
@Component
class AdminSeeder implements ApplicationRunner {

    private static final Logger LOG = LoggerFactory.getLogger(AdminSeeder.class);

    private final SecurityProperties security;
    private final GhisaProperties ghisa;
    private final AppUserService users;

    AdminSeeder(SecurityProperties security, GhisaProperties ghisa, AppUserService users) {
        this.security = security;
        this.ghisa = ghisa;
        this.users = users;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!security.adminEmail().isBlank()) {
            users.ensureAdmin(security.adminEmail(), ghisa.userId());
            LOG.info("Administrator account ready");
        } else if (security.login() && users.count() == 0) {
            LOG.warn("The login is on but nobody can log in: set GHISA_ADMIN_EMAIL (docs/accesso-dal-cellulare.md)");
        }
    }
}
