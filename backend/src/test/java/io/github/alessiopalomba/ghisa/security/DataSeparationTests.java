package io.github.alessiopalomba.ghisa.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.head;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/** Two people, one database: each sees only their own data, and only the administrator reaches Hevy and Claude (ADR 0021). */
@SpringBootTest(
        properties = {
            "ghisa.security.login=true",
            "ghisa.security.google-client-id=test-id",
            "ghisa.security.google-client-secret=test-secret"
        })
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class DataSeparationTests {

    private static final UUID ALICE = UUID.fromString("00000000-0000-0000-0000-0000000000a1");
    private static final UUID BOB = UUID.fromString("00000000-0000-0000-0000-0000000000b2");
    private static final String INJURY =
            "{\"bodyArea\":\"polso\",\"kind\":\"MUSCLE\",\"status\":\"ACTIVE\",\"description\":\"prova\","
                    + "\"currentCondition\":\"ok\",\"muscleGroups\":[\"forearms\"],\"startedOn\":\""
                    + java.time.LocalDate.now().minusDays(3) + "\"}";

    private static final String WORKOUT = """
            {"title": "Prova", "startTime": "2026-11-09T18:00:00Z", "endTime": "2026-11-09T19:00:00Z", "sets": [
              {"exerciseIndex": 0, "templateId": "gx-barbell-squat", "exerciseTitle": "Squat", "setIndex": 0, "type": "normal"}]}
            """;

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcClient jdbc;

    @BeforeEach
    void cleanTables() {
        jdbc.sql("DELETE FROM meal_entry").update();
        jdbc.sql("DELETE FROM run").update();
        jdbc.sql("DELETE FROM supplement").update();
        jdbc.sql("DELETE FROM injury").update();
        jdbc.sql("DELETE FROM workout").update();
        jdbc.sql("DELETE FROM own_routine").update();
        jdbc.sql("DELETE FROM hevy_resource_raw").update();
        // A session without its account is ended (deleted accounts): both people have one.
        jdbc.sql("DELETE FROM app_user").update();
        for (UUID id : new UUID[] {ALICE, BOB}) {
            jdbc.sql("INSERT INTO app_user (id, email, role, created_at) VALUES (?, ?, 'USER', now())")
                    .params(id, id + "@example.com")
                    .update();
        }
    }

    private static RequestPostProcessor as(UUID id, String role) {
        OidcIdToken token = OidcIdToken.withTokenValue("t")
                .subject("s-" + id)
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(60))
                .claim("email", id + "@example.com")
                .build();
        GhisaOidcUser user =
                new GhisaOidcUser(List.of(new SimpleGrantedAuthority("ROLE_" + role)), token, null, "email", id);
        Authentication auth = new TestingAuthenticationToken(user, "n", "ROLE_" + role);
        return authentication(auth);
    }

    @Test
    void theSameDiaryIdBelongsToEachPersonSeparately() throws Exception {
        String path = "/api/nutrition/entries/00000000-0000-0000-0000-000000000030";
        // Relative to today: /eaten only looks back 60 days.
        var day = java.time.LocalDate.now().minusDays(1);
        String entry = "{\"date\":\"" + day + "\",\"meal\":\"SNACK\",\"name\":\"prova\",\"grams\":10,"
                + "\"kcal\":1,\"protein\":0,\"carbs\":0,\"fat\":0}";
        mvc.perform(put(path)
                        .header("Host", "localhost")
                        .with(as(ALICE, "ADMIN"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(entry))
                .andExpect(status().isOk());

        mvc.perform(get("/api/nutrition/eaten").header("Host", "localhost").with(as(ALICE, "ADMIN")))
                .andExpect(jsonPath("$.length()").value(1));
        mvc.perform(get("/api/nutrition/days/" + day)
                        .header("Host", "localhost")
                        .with(as(BOB, "USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.entries.length()").value(0));
        mvc.perform(get("/api/nutrition/eaten").header("Host", "localhost").with(as(BOB, "USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
        mvc.perform(delete(path)
                        .header("Host", "localhost")
                        .with(as(BOB, "USER"))
                        .with(csrf()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/nutrition/export").header("Host", "localhost").with(as(BOB, "USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.entries.length()").value(0));
    }

    @Test
    void theSameSupplementIdBelongsToEachPersonSeparately() throws Exception {
        String path = "/api/supplements/00000000-0000-0000-0000-000000000031";
        mvc.perform(put(path)
                        .header("Host", "localhost")
                        .with(as(ALICE, "ADMIN"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"prova\"}"))
                .andExpect(status().isOk());

        mvc.perform(get(path).header("Host", "localhost").with(as(BOB, "USER"))).andExpect(status().isNotFound());
        mvc.perform(put("/api/supplements/days/2026-11-09/00000000-0000-0000-0000-000000000031")
                        .header("Host", "localhost")
                        .with(as(BOB, "USER"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isNotFound());
        mvc.perform(delete(path)
                        .header("Host", "localhost")
                        .with(as(BOB, "USER"))
                        .with(csrf()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/supplements/export").header("Host", "localhost").with(as(BOB, "USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.supplements.length()").value(0));
    }

    @Test
    void eachPersonSeesOnlyTheirOwnRuns() throws Exception {
        String path = "/api/week/runs/00000000-0000-0000-0000-000000000033";
        mvc.perform(put(path)
                        .header("Host", "localhost")
                        .with(as(ALICE, "ADMIN"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"date\":\"2026-11-09\",\"kind\":\"EASY\",\"durationSeconds\":60,\"title\":\"x\"}"))
                .andExpect(status().isOk());

        mvc.perform(delete(path)
                        .header("Host", "localhost")
                        .with(as(BOB, "USER"))
                        .with(csrf()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/week/export").header("Host", "localhost").with(as(BOB, "USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.runs.length()").value(0));
    }

    @Test
    void eachPersonSeesOnlyTheirOwnInjuries() throws Exception {
        mvc.perform(post("/api/injuries")
                        .header("Host", "localhost")
                        .with(as(ALICE, "ADMIN"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(INJURY))
                .andExpect(status().is2xxSuccessful());

        mvc.perform(get("/api/injuries").header("Host", "localhost").with(as(ALICE, "ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
        mvc.perform(get("/api/injuries").header("Host", "localhost").with(as(BOB, "USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
        assertThat(jdbc.sql("SELECT user_id FROM injury").query(UUID.class).single())
                .isEqualTo(ALICE);
    }

    @Test
    void anotherPersonCannotChangeSomeoneElsesInjury() throws Exception {
        mvc.perform(post("/api/injuries")
                        .header("Host", "localhost")
                        .with(as(ALICE, "ADMIN"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(INJURY))
                .andExpect(status().is2xxSuccessful());
        UUID id = jdbc.sql("SELECT id FROM injury").query(UUID.class).single();

        mvc.perform(put("/api/injuries/" + id)
                        .header("Host", "localhost")
                        .with(as(BOB, "USER"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(INJURY))
                .andExpect(status().isNotFound());
    }

    @Test
    void anotherPersonCannotDeleteSomeoneElsesInjury() throws Exception {
        mvc.perform(post("/api/injuries")
                        .header("Host", "localhost")
                        .with(as(ALICE, "ADMIN"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(INJURY))
                .andExpect(status().is2xxSuccessful());
        UUID id = jdbc.sql("SELECT id FROM injury").query(UUID.class).single();

        mvc.perform(delete("/api/injuries/" + id)
                        .header("Host", "localhost")
                        .with(as(BOB, "USER"))
                        .with(csrf()))
                .andExpect(status().isNotFound());
        assertThat(jdbc.sql("SELECT count(*) FROM injury").query(Long.class).single())
                .isEqualTo(1);

        mvc.perform(delete("/api/injuries/" + id)
                        .header("Host", "localhost")
                        .with(as(ALICE, "ADMIN"))
                        .with(csrf()))
                .andExpect(status().isNoContent());
        assertThat(jdbc.sql("SELECT count(*) FROM injury").query(Long.class).single())
                .isZero();
    }

    @Test
    void anotherPersonCanNeitherReadNorDeleteSomeoneElsesWorkout() throws Exception {
        String url = "/api/workouts/" + UUID.randomUUID();
        mvc.perform(put(url).header("Host", "localhost")
                        .with(as(ALICE, "ADMIN"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(WORKOUT))
                .andExpect(status().isOk());

        mvc.perform(get(url).header("Host", "localhost").with(as(BOB, "USER"))).andExpect(status().isNotFound());
        mvc.perform(post("/api/coach/debrief/" + url.substring(url.lastIndexOf('/') + 1))
                        .header("Host", "localhost")
                        .with(as(BOB, "ADMIN"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isNotFound());
        for (String list : new String[] {"/api/workouts", "/api/workouts/export", "/api/last-sets"}) {
            mvc.perform(get(list).header("Host", "localhost").with(as(BOB, "USER")))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.length()").value(0));
        }
        mvc.perform(delete(url)
                        .header("Host", "localhost")
                        .with(as(BOB, "USER"))
                        .with(csrf()))
                .andExpect(status().isNotFound());
        // The same id sent by someone else is another workout: Alice's stays as it was.
        mvc.perform(put(url).header("Host", "localhost")
                        .with(as(BOB, "USER"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(WORKOUT.replace("Prova", "Altra")))
                .andExpect(status().isOk());
        assertThat(jdbc.sql("SELECT title FROM workout WHERE user_id = ?")
                        .param(ALICE)
                        .query(String.class)
                        .single())
                .isEqualTo("Prova");
    }

    @Test
    void anotherPersonCanNeitherReadDeleteNorImportSomeoneElsesRoutine() throws Exception {
        String url = "/api/own-routines/" + UUID.randomUUID();
        mvc.perform(put(url).header("Host", "localhost")
                        .with(as(ALICE, "ADMIN"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\": \"Mia\", \"exercises\": []}"))
                .andExpect(status().isOk());
        jdbc.sql("""
                INSERT INTO hevy_resource_raw (user_id, kind, hevy_id, payload, synced_at)
                VALUES (?, 'ROUTINE', 'a-1', CAST(? AS jsonb), now())
                """)
                .params(
                        ALICE,
                        "{\"id\": \"a-1\", \"title\": \"A\", \"updated_at\": \"2026-12-01T10:00:00Z\", \"exercises\": []}")
                .update();

        mvc.perform(get("/api/own-routines").header("Host", "localhost").with(as(BOB, "USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
        mvc.perform(delete(url)
                        .header("Host", "localhost")
                        .with(as(BOB, "USER"))
                        .with(csrf()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/own-routines/archived")
                        .header("Host", "localhost")
                        .with(as(BOB, "USER")))
                .andExpect(jsonPath("$.length()").value(0));
        for (String action : new String[] {"/archive", "/restore"}) {
            mvc.perform(post(url + action)
                            .header("Host", "localhost")
                            .with(as(BOB, "USER"))
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{}"))
                    .andExpect(status().isNotFound());
        }
        mvc.perform(post("/api/own-routines/import")
                        .header("Host", "localhost")
                        .with(as(BOB, "USER"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(jsonPath("$.imported").value(0));
        mvc.perform(put(url).header("Host", "localhost")
                        .with(as(BOB, "USER"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\": \"Sua\", \"exercises\": []}"))
                .andExpect(status().isOk());
        assertThat(jdbc.sql("SELECT title FROM own_routine WHERE user_id = ?")
                        .param(ALICE)
                        .query(String.class)
                        .single())
                .isEqualTo("Mia");
    }

    @Test
    void anOrdinaryUserCannotStartHevyOrClaude() throws Exception {
        for (String path : new String[] {
            "/api/sync",
            "/api/chat",
            "/api/interview/advice",
            "/api/coach/morning",
            "/api/coach/run",
            "/api/coach/today",
            "/api/coach/review",
            "/api/coach/debrief/" + UUID.randomUUID(),
            "/api/routine-proposals",
            "/api/program-proposals",
            "/api/plan-proposals",
            "/api/injuries/" + UUID.randomUUID() + "/advice",
            "/api/plans/" + UUID.randomUUID() + "/phases/" + UUID.randomUUID() + "/archive",
            "/api/plans/" + UUID.randomUUID() + "/advance",
            "/api/plans/" + UUID.randomUUID() + "/phases/" + UUID.randomUUID() + "/postpone?weeks=1",
            "/api/plan-start/after/" + UUID.randomUUID()
        }) {
            mvc.perform(post(path)
                            .header("Host", "localhost")
                            .with(as(BOB, "USER"))
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{}"))
                    .andExpect(status().isForbidden());
        }
    }

    @Test
    void anOrdinaryUserStillReadsTheirOwnPages() throws Exception {
        mvc.perform(get("/api/summary").header("Host", "localhost").with(as(BOB, "USER")))
                .andExpect(status().isOk());
        mvc.perform(get("/api/plans/active").header("Host", "localhost").with(as(BOB, "USER")))
                .andExpect(status().is(org.hamcrest.Matchers.not(403)));
    }

    @Test
    void onlyTheAdministratorReadsWhetherHevyWasImported() throws Exception {
        mvc.perform(get("/api/sync").header("Host", "localhost").with(as(ALICE, "USER")))
                .andExpect(status().isForbidden());
        mvc.perform(head("/api/sync").header("Host", "localhost").with(as(ALICE, "USER")))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/sync").header("Host", "localhost").with(as(ALICE, "ADMIN")))
                .andExpect(status().isOk());
    }

    @Test
    void theAdministratorIsNotBlockedByTheRoleRule() throws Exception {
        int status = mvc.perform(post("/api/sync")
                        .header("Host", "localhost")
                        .with(as(ALICE, "ADMIN"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andReturn()
                .getResponse()
                .getStatus();
        assertThat(status).isNotEqualTo(403);
    }
}
