package io.github.alessiopalomba.ghisa.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/** The one confirm of the coach interview (ADR 0037): nothing before it, then all or nothing, invented data. */
@SpringBootTest(
        properties = {
            "ghisa.security.login=true",
            "ghisa.security.google-client-id=test-id",
            "ghisa.security.google-client-secret=test-secret"
        })
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class InterviewTests {

    private static final UUID USER = UUID.fromString("00000000-0000-0000-0000-0000000000d4");
    private static final String PROFILE = "\"profile\": {\"goal\": \"forza\", \"trainingWeekdays\": [5, 1, 1],"
            + " \"trainingTime\": \"18:30\", \"daysPerWeek\": 2, \"allergies\": \"arachidi\", \"kitchen\": \"forno\","
            + " \"budget\": \"medio\", \"foodTastes\": \"legumi\"}";
    private static final String INJURY = "{\"bodyArea\": \"spalla\", \"kind\": \"MUSCLE\", \"status\": \"ACTIVE\","
            + " \"muscleGroups\": [], \"startedOn\": \"2026-01-10\"}";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcClient jdbc;

    @BeforeEach
    void oneAccount() {
        jdbc.sql("DELETE FROM athlete_profile").update();
        jdbc.sql("DELETE FROM injury").update();
        jdbc.sql("DELETE FROM app_user WHERE id = ?").param(USER).update();
        jdbc.sql("INSERT INTO app_user (id, email, role, created_at) VALUES (?, 'd@example.com', 'USER', now())")
                .param(USER)
                .update();
    }

    private static RequestPostProcessor user() {
        OidcIdToken token = OidcIdToken.withTokenValue("t")
                .subject("s")
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(60))
                .claim("email", "d@example.com")
                .build();
        GhisaOidcUser user =
                new GhisaOidcUser(List.of(new SimpleGrantedAuthority("ROLE_USER")), token, null, "email", USER);
        return authentication(new TestingAuthenticationToken(user, "n", "ROLE_USER"));
    }

    private int send(String path, String body) throws Exception {
        return mvc.perform(post(path)
                        .header("Host", "localhost")
                        .with(user())
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andReturn()
                .getResponse()
                .getStatus();
    }

    private long rows(String table) {
        return jdbc.sql("SELECT count(*) FROM " + table + " WHERE user_id = ?")
                .param(USER)
                .query(Long.class)
                .single();
    }

    @Test
    void savesEverythingAtOnceAndOnlyOnce() throws Exception {
        String body = "{" + PROFILE + ", \"injury\": " + INJURY + "}";

        assertThat(send("/api/interview", body)).isEqualTo(204);
        assertThat(send("/api/interview", body)).isEqualTo(204);

        assertThat(rows("injury")).isEqualTo(1);
        String saved = mvc.perform(
                        get("/api/profile").header("Host", "localhost").with(user()))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        assertThat(saved)
                .contains("\"trainingWeekdays\":[1,5]", "\"trainingTime\":\"18:30:00\"")
                .contains("arachidi", "forno", "medio", "legumi");
    }

    @Test
    void addsToTheOpenInjuryOfTheSameAreaAndKeepsWhatWasThere() throws Exception {
        String first = INJURY.replace("\"muscleGroups\"", "\"currentCondition\": \"prima\", \"muscleGroups\"");
        String later = first.replace("prima", "dopo")
                .replace("spalla", "Spalla")
                .replace("2026-01-10", "2026-02-01")
                .replace("MUSCLE", "TENDON");

        assertThat(send("/api/interview", "{" + PROFILE + ", \"injury\": " + first + "}"))
                .isEqualTo(204);
        assertThat(send("/api/interview", "{" + PROFILE + ", \"injury\": " + later + "}"))
                .isEqualTo(204);
        assertThat(send("/api/interview", "{" + PROFILE + ", \"injury\": " + later + "}"))
                .isEqualTo(204);

        assertThat(rows("injury")).isEqualTo(1);
        assertThat(jdbc.sql("SELECT kind || ' ' || started_on || ' ' || current_condition FROM injury")
                        .query(String.class)
                        .single())
                .isEqualTo("TENDON 2026-01-10 prima\ndopo");
    }

    @Test
    void aMissingMuscleOnAnOpenInjuryIsRefused() throws Exception {
        assertThat(send("/api/interview", "{" + PROFILE + ", \"injury\": " + INJURY + "}"))
                .isEqualTo(204);

        String broken = INJURY.replace("\"muscleGroups\": []", "\"muscleGroups\": [null]");

        assertThat(send("/api/interview", "{" + PROFILE + ", \"injury\": " + broken + "}"))
                .isEqualTo(400);
    }

    @Test
    void parallelConfirmsWriteTheInjuryOnce() throws Exception {
        String body = "{" + PROFILE + ", \"injury\": " + INJURY + "}";
        try (var pool = Executors.newFixedThreadPool(4)) {
            var answers = pool.invokeAll(Collections.nCopies(4, () -> send("/api/interview", body)));
            for (var answer : answers) {
                assertThat(answer.get()).isEqualTo(204);
            }
        }

        assertThat(rows("injury")).isEqualTo(1);
    }

    @Test
    void writesNothingWhenOnePartIsRefused() throws Exception {
        String badInjury = INJURY.replace("2026-01-10", "2999-01-01");

        assertThat(send("/api/interview", "{" + PROFILE + ", \"injury\": " + badInjury + "}"))
                .isEqualTo(400);
        assertThat(send("/api/interview", "{\"profile\": {\"trainingWeekdays\": [8]}}"))
                .isEqualTo(400);
        assertThat(send("/api/interview", "{}")).isEqualTo(400);

        assertThat(rows("athlete_profile")).isZero();
        assertThat(rows("injury")).isZero();
    }

    @Test
    void theAnswersOfAnOrdinaryUserCannotBeSentToClaude() throws Exception {
        assertThat(send("/api/interview", "{" + PROFILE + "}")).isEqualTo(204);

        assertThat(send("/api/chat", "{\"messages\": []}")).isEqualTo(403);
        assertThat(send("/api/interview/advice", "{\"step\": \"GOAL\", \"answers\": \"x\"}"))
                .isEqualTo(403);
    }
}
