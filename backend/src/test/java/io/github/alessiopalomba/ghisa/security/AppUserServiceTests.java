package io.github.alessiopalomba.ghisa.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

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

/** Who may log in with signup closed, against a real database (ADR 0021). */
@SpringBootTest(properties = "ghisa.security.signup-open=false")
@Import(TestcontainersConfiguration.class)
class AppUserServiceTests {

    private static final UUID ADMIN_ID = UUID.fromString("00000000-0000-0000-0000-0000000000aa");

    @Autowired
    private AppUserService users;

    @Autowired
    private JdbcClient jdbc;

    @BeforeEach
    void emptyTheList() {
        jdbc.sql("DELETE FROM app_user").update();
    }

    private String column(String column, String email) {
        return jdbc.sql("SELECT " + column + " FROM app_user WHERE email = :e")
                .param("e", email)
                .query(String.class)
                .single();
    }

    @Test
    void theAdministratorIsCreatedOnceWithTheIdOfTheStoredData() {
        AppUser admin = users.ensureAdmin("  Alessio@Example.COM ", ADMIN_ID);
        AppUser again = users.ensureAdmin("alessio@example.com", ADMIN_ID);

        assertThat(admin.id()).isEqualTo(ADMIN_ID);
        assertThat(admin.role()).isEqualTo(UserRole.ADMIN);
        assertThat(admin.email()).isEqualTo("alessio@example.com");
        assertThat(again.id()).isEqualTo(ADMIN_ID);
        assertThat(users.count()).isEqualTo(1);
    }

    @Test
    void changingTheAdministratorsAddressKeepsTheRowAndForgetsGoogleId() {
        users.ensureAdmin("old@example.com", ADMIN_ID);
        users.signIn("old@example.com", "sub-old", true);

        AppUser changed = users.ensureAdmin("new@example.com", ADMIN_ID);

        assertThat(changed.id()).isEqualTo(ADMIN_ID);
        assertThat(users.count()).isEqualTo(1);
        assertThat(column("email", "new@example.com")).isEqualTo("new@example.com");
        assertThat(jdbc.sql("SELECT google_sub FROM app_user")
                        .query(String.class)
                        .optional())
                .isEmpty();
    }

    @Test
    void anInvitedPersonWithAVerifiedEmailGetsInAndTheirGoogleIdIsKept() {
        users.ensureAdmin("alessio@example.com", ADMIN_ID);

        var first = users.signIn("Alessio@Example.com", "sub-1", true);
        var second = users.signIn("alessio@example.com", "sub-1", true);

        assertThat(first).isPresent();
        assertThat(first.get().id()).isEqualTo(ADMIN_ID);
        assertThat(second).isPresent();
        assertThat(column("google_sub", "alessio@example.com")).isEqualTo("sub-1");
        assertThat(jdbc.sql("SELECT last_login_at IS NOT NULL FROM app_user")
                        .query(Boolean.class)
                        .single())
                .isTrue();
    }

    @Test
    void anotherGoogleAccountWithTheSameEmailIsRefusedOnceTheIdIsKnown() {
        users.ensureAdmin("alessio@example.com", ADMIN_ID);
        users.signIn("alessio@example.com", "sub-1", true);

        assertThat(users.signIn("alessio@example.com", "sub-2", true)).isEmpty();
    }

    @Test
    void aGoogleIdAlreadyUsedByAnotherRowIsRefused() {
        users.ensureAdmin("alessio@example.com", ADMIN_ID);
        jdbc.sql("INSERT INTO app_user (id, email, role, created_at) VALUES (:id, 'friend@example.com', 'USER', now())")
                .param("id", UUID.randomUUID())
                .update();
        users.signIn("alessio@example.com", "sub-1", true);

        assertThat(users.signIn("friend@example.com", "sub-1", true)).isEmpty();
    }

    @Test
    void theApplicationDoesNotStartWithTheAdministratorsAddressOnAnOrdinaryAccount() {
        jdbc.sql("INSERT INTO app_user (id, email, role, created_at) VALUES (:id, 'friend@example.com', 'USER', now())")
                .param("id", UUID.randomUUID())
                .update();

        assertThatThrownBy(() -> users.ensureAdmin("friend@example.com", ADMIN_ID))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("GHISA_ADMIN_EMAIL");
        assertThat(column("role", "friend@example.com")).isEqualTo("USER");
    }

    @Test
    void whoIsNotOnTheListIsRefused() {
        users.ensureAdmin("alessio@example.com", ADMIN_ID);

        assertThat(users.signIn("stranger@example.com", "sub-9", true)).isEmpty();
    }

    @Test
    void anEmailGoogleHasNotVerifiedIsRefusedEvenIfOnTheList() {
        users.ensureAdmin("alessio@example.com", ADMIN_ID);

        assertThat(users.signIn("alessio@example.com", "sub-1", false)).isEmpty();
        assertThat(jdbc.sql("SELECT google_sub FROM app_user")
                        .query(String.class)
                        .optional())
                .as("nothing was bound")
                .isEmpty();
    }

    @Test
    void missingPiecesAreRefused() {
        users.ensureAdmin("alessio@example.com", ADMIN_ID);

        assertThat(users.signIn(null, "sub-1", true)).isEmpty();
        assertThat(users.signIn("   ", "sub-1", true)).isEmpty();
        assertThat(users.signIn("alessio@example.com", null, true)).isEmpty();
        assertThat(users.signIn("alessio@example.com", " ", true)).isEmpty();
    }
}
