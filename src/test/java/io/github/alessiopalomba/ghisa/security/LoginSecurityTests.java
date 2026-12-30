package io.github.alessiopalomba.ghisa.security;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.oidcLogin;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;

/** The login turned on, as in production: nothing under /api opens without a session (ADR 0021). */
@SpringBootTest(
        properties = {
            "ghisa.security.login=true",
            "ghisa.security.google-client-id=test-id",
            "ghisa.security.google-client-secret=test-secret",
            "ghisa.security.admin-email=admin@example.com"
        })
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class LoginSecurityTests {

    @Autowired
    private MockMvc mvc;

    @Test
    void withoutASessionTheApiAnswers401NotARedirect() throws Exception {
        mvc.perform(get("/api/me")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/summary")).andExpect(status().isUnauthorized());
    }

    @Test
    void aWriteWithoutASessionIsRefusedBeforeAnythingElse() throws Exception {
        mvc.perform(post("/api/sync").with(csrf())).andExpect(status().isUnauthorized());
    }

    @Test
    void theHealthCheckStaysOpenForDocker() throws Exception {
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
    }

    @Test
    void startingTheLoginSendsToGoogle() throws Exception {
        mvc.perform(get("/api/auth/google"))
                .andExpect(status().is3xxRedirection())
                .andExpect(
                        header().string("Location", org.hamcrest.Matchers.startsWith("https://accounts.google.com/")));
    }

    @Test
    void anInvitedPersonSeesWhoTheyAre() throws Exception {
        mvc.perform(get("/api/me")
                        .header("Host", "localhost")
                        .with(oidcLogin()
                                .authorities(new SimpleGrantedAuthority("ROLE_ADMIN"))
                                .idToken(t ->
                                        t.claim("email", "admin@example.com").claim("name", "Admin"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.login").value(true))
                .andExpect(jsonPath("$.email").value("admin@example.com"))
                .andExpect(jsonPath("$.role").value("ADMIN"));
    }

    @Test
    void theRoleIsTheRoleAuthorityNotWhatSpringAdds() throws Exception {
        mvc.perform(get("/api/me")
                        .header("Host", "localhost")
                        .with(oidcLogin()
                                .authorities(
                                        new SimpleGrantedAuthority("FACTOR_AUTHORIZATION_CODE"),
                                        new SimpleGrantedAuthority("ROLE_ADMIN"))))
                .andExpect(jsonPath("$.role").value("ADMIN"));
    }

    @Test
    void googleAlwaysAsksWhichAccount() throws Exception {
        mvc.perform(get("/api/auth/google"))
                .andExpect(header().string("Location", org.hamcrest.Matchers.containsString("prompt=select_account")));
    }

    @Test
    void aPostWithASessionButNoCsrfTokenIsRefused() throws Exception {
        mvc.perform(post("/api/sync").with(oidcLogin())).andExpect(status().isForbidden());
    }

    @Test
    void theCsrfCookieIsHandedToThePage() throws Exception {
        mvc.perform(get("/api/me").header("Host", "localhost").with(oidcLogin()))
                .andExpect(cookie().exists("XSRF-TOKEN"));
    }

    @Test
    void logoutEndsTheSession() throws Exception {
        mvc.perform(post("/api/logout").with(oidcLogin()).with(csrf())).andExpect(status().isOk());
    }

    @Test
    void theReturnAddressFollowsThePublicUrlWhenThereIsOne() {
        org.assertj.core.api.Assertions.assertThat(LoginSecurityConfig.returnAddress("https://pc.tail.ts.net/"))
                .isEqualTo("https://pc.tail.ts.net/api/auth/callback/{registrationId}");
        org.assertj.core.api.Assertions.assertThat(LoginSecurityConfig.returnAddress("  "))
                .isEqualTo("{baseUrl}/api/auth/callback/{registrationId}");
        org.assertj.core.api.Assertions.assertThat(LoginSecurityConfig.returnAddress(null))
                .isEqualTo("{baseUrl}/api/auth/callback/{registrationId}");
    }
}
