package io.github.alessiopalomba.ghisa.security;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import io.github.alessiopalomba.ghisa.model.account.AppUser;
import io.github.alessiopalomba.ghisa.model.account.UserRole;
import io.github.alessiopalomba.ghisa.service.account.AppUserService;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

/** Signup open, the default: whoever has a verified Google email gets an account at the first login (ADR 0021). */
@SpringBootTest(properties = "ghisa.limits.users=3")
@Import(TestcontainersConfiguration.class)
class OpenSignupTests {

    private static final UUID ADMIN_ID = UUID.fromString("00000000-0000-0000-0000-0000000000aa");

    @Autowired
    private AppUserService users;

    @Autowired
    private JdbcClient jdbc;

    @BeforeEach
    void onlyTheAdministrator() {
        jdbc.sql("DELETE FROM app_user").update();
        users.ensureAdmin("admin@example.com", ADMIN_ID);
    }

    @Test
    void anUnknownPersonBecomesAUserOnceAndComesBackAsTheSame() {
        AppUser first = users.signIn(" New@Example.com ", "sub-new", true).orElseThrow();
        AppUser again = users.signIn("new@example.com", "sub-new", true).orElseThrow();

        assertThat(first.role()).isEqualTo(UserRole.USER);
        assertThat(first.id()).isNotEqualTo(ADMIN_ID);
        assertThat(first.email()).isEqualTo("new@example.com");
        assertThat(again.id()).isEqualTo(first.id());
        assertThat(users.count()).isEqualTo(2);
    }

    @Test
    void theAdministratorStaysTheAdministrator() {
        AppUser admin = users.signIn("admin@example.com", "sub-admin", true).orElseThrow();

        assertThat(admin.id()).isEqualTo(ADMIN_ID);
        assertThat(admin.role()).isEqualTo(UserRole.ADMIN);
        assertThat(users.signIn("admin@example.com", "sub-other", true)).isEmpty();
    }

    @Test
    void withAllTheSeatsTakenNobodyNewGetsInButWhoIsInStillDoes() {
        users.signIn("one@example.com", "sub-1", true);
        users.signIn("two@example.com", "sub-2", true);

        assertThat(users.signIn("three@example.com", "sub-3", true)).isEmpty();
        assertThat(users.signIn("one@example.com", "sub-1", true)).isPresent();
        assertThat(users.signIn("admin@example.com", "sub-admin", true)).isPresent();
    }

    @Test
    void anUnverifiedEmailCreatesNothing() {
        assertThat(users.signIn("new@example.com", "sub-new", false)).isEmpty();
        assertThat(users.count()).isEqualTo(1);
    }

    @Test
    void aKnownGoogleAccountWithANewEmailGetsNoSecondAccount() {
        users.signIn("new@example.com", "sub-new", true);

        assertThat(users.signIn("other@example.com", "sub-new", true)).isEmpty();
        assertThat(users.count()).isEqualTo(2);
    }
}
