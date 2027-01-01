package io.github.alessiopalomba.ghisa.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import io.github.alessiopalomba.ghisa.controller.HevySyncController;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Deleting the account: every row of that person goes, nobody else's, and their other sessions are over (ADR 0021). */
@SpringBootTest(
        properties = {
            "ghisa.security.login=true",
            "ghisa.security.google-client-id=test-id",
            "ghisa.security.google-client-secret=test-secret"
        })
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class AccountDeletionTests {

    private static final UUID ADMIN = UUID.fromString("00000000-0000-0000-0000-0000000000a1");
    private static final UUID BOB = UUID.fromString("00000000-0000-0000-0000-0000000000b2");
    private static final UUID CAROL = UUID.fromString("00000000-0000-0000-0000-0000000000c3");

    /** One row in each table, parents first; {@code :u} is the person, {@code :x} and {@code :y} ids for them. */
    private static final List<String> ROWS = List.of(
            "athlete_profile (user_id, updated_at) VALUES (:u, now())",
            "coach_note (id, user_id, text, created_at) VALUES (:x, :u, 'n', now())",
            "conversation (id, user_id, title, updated_at) VALUES (:x, :u, 't', now())",
            "chat_message (user_id, conversation_id, role, content) VALUES (:u, :x, 'user', 'c')",
            "workout (user_id, id, title, start_time, end_time) VALUES (:u, :x, 't', now(), now())",
            "workout_set (user_id, workout_id, exercise_index, set_index, template_id, exercise_title, type)"
                    + " VALUES (:u, :x, 0, 0, 't', 'e', 'normal')",
            "own_routine (user_id, id, title, updated_at) VALUES (:u, :x, 't', now())",
            "own_routine_exercise (user_id, routine_id, exercise_index, template_id, title) VALUES (:u, :x, 0, 't', 'e')",
            "own_routine_set (user_id, routine_id, exercise_index, set_index, type) VALUES (:u, :x, 0, 0, 'normal')",
            "dismissed_hevy_routine (user_id, hevy_id) VALUES (:u, 'gone')",
            "nutrition_goal (user_id, goal, activity_factor) VALUES (:u, 'MAINTAIN', 1.5)",
            "food (user_id, id, name, kcal, protein, carbs, fat) VALUES (:u, :x, 'f', 1, 0, 0, 0)",
            "meal_entry (user_id, id, date, meal, name, grams, kcal, protein, carbs, fat)"
                    + " VALUES (:u, :x, current_date, 'SNACK', 'm', 1, 1, 0, 0, 0)",
            "saved_meal (user_id, id, name) VALUES (:u, :x, 's')",
            "saved_meal_item (user_id, meal_id, item_index, name, grams, kcal, protein, carbs, fat)"
                    + " VALUES (:u, :x, 0, 'i', 1, 1, 0, 0, 0)",
            "supplement (user_id, id, name, active) VALUES (:u, :x, 's', true)",
            "supplement_intake (user_id, supplement_id, date) VALUES (:u, :x, current_date)",
            "weekly_session (user_id, id, valid_from, start_time, kind) VALUES (:u, :x, current_date, '07:00', 'REST')",
            "session_choice (user_id, session_id, date, skipped) VALUES (:u, :x, current_date, true)",
            "morning_exercise (user_id, position, name, sets, reps) VALUES (:u, 0, 'm', 1, 10)",
            "morning_done (user_id, date) VALUES (:u, current_date)",
            "health_token (user_id, token_hash, created_at) VALUES (:u, :u::text, now())",
            "health_day (user_id, date, weight_kg) VALUES (:u, '2026-11-09', 80)",
            "daily_check (user_id, date, sleep, energy, soreness) VALUES (:u, current_date, 3, 3, 3)",
            "run (user_id, id, date, kind, duration_seconds) VALUES (:u, :x, current_date, 'EASY', 60)",
            "wake_time (user_id, at_time) VALUES (:u, '07:00')",
            "meal_time (user_id, position, name, at_time) VALUES (:u, 0, 'Pranzo', '13:00')",
            "training_plan (id, user_id, name, days_per_week, starts_on, status, created_at, updated_at)"
                    + " VALUES (:x, :u, 'p', 3, current_date, 'ACTIVE', now(), now())",
            "plan_phase (id, plan_id, user_id, position, kind, name, weeks) VALUES (:y, :x, :u, 0, 'k', 'n', 1)",
            "routine_archive (id, user_id, routine_id, title, payload, archived_at) VALUES (:x, :u, 'r', 't', '{}', now())",
            "injury (id, user_id, body_area, kind, status, started_on, created_at, updated_at)"
                    + " VALUES (:x, :u, 'a', 'MUSCLE', 'ACTIVE', current_date, now(), now())",
            "hevy_write_audit (id, user_id, resource_kind, resource_id, attempted_at, previous_payload, sent_payload)"
                    + " VALUES (:x, :u, 'ROUTINE', 'r', now(), '{}', '{}')",
            "hevy_resource_raw (user_id, kind, hevy_id, payload, synced_at) VALUES (:u, 'ROUTINE', 'r', '{}', now())",
            "hevy_workout_raw (user_id, hevy_workout_id, payload, hevy_updated_at) VALUES (:u, 'w', '{}', now())",
            "hevy_sync_state (user_id, last_sync_started_at) VALUES (:u, now())");

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private HevySyncController hevySync;

    private static RequestPostProcessor as(UUID id, String role) {
        OidcIdToken token = OidcIdToken.withTokenValue("t")
                .subject("s-" + id)
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(60))
                .claim("email", id + "@example.com")
                .build();
        GhisaOidcUser user =
                new GhisaOidcUser(List.of(new SimpleGrantedAuthority("ROLE_" + role)), token, null, "email", id);
        return authentication(new TestingAuthenticationToken(user, "n", "ROLE_" + role));
    }

    private void account(UUID id, String role) {
        jdbc.sql("INSERT INTO app_user (id, email, role, created_at) VALUES (?, ?, ?, now())")
                .params(id, id + "@example.com", role)
                .update();
    }

    /** The tables that hold data of a person, as the database itself says. */
    private List<String> userTables() {
        return jdbc.sql("""
                SELECT table_name FROM information_schema.columns
                WHERE table_schema = current_schema() AND column_name = 'user_id' ORDER BY table_name
                """).query(String.class).list();
    }

    private long rows(String table, UUID user) {
        return jdbc.sql("SELECT count(*) FROM " + table + " WHERE user_id = ?")
                .param(user)
                .query(Long.class)
                .single();
    }

    /** A row for the person in every table. A new table with a user_id needs a row in {@link #ROWS}. */
    private void seedEveryTable(UUID person) {
        UUID own = UUID.randomUUID();
        UUID other = UUID.randomUUID();
        for (String row : ROWS) {
            var statement = jdbc.sql("INSERT INTO " + row).param("u", person);
            if (row.contains(":x")) {
                statement = statement.param("x", own);
            }
            if (row.contains(":y")) {
                statement = statement.param("y", other);
            }
            statement.update();
        }
    }

    @BeforeEach
    void threeAccounts() {
        for (String row : ROWS.reversed()) {
            jdbc.sql("DELETE FROM " + row.substring(0, row.indexOf(' '))).update();
        }
        jdbc.sql("DELETE FROM app_user").update();
        account(ADMIN, "ADMIN");
        account(BOB, "USER");
        account(CAROL, "USER");
    }

    private void deleteAccountAs(UUID id, String role) throws Exception {
        mvc.perform(delete("/api/account")
                        .header("Host", "localhost")
                        .with(as(id, role))
                        .with(csrf()))
                .andExpect(status().isNoContent());
    }

    @Test
    void everyRowOfThePersonGoesAndNobodyElses() throws Exception {
        seedEveryTable(BOB);
        seedEveryTable(CAROL);
        for (String table : userTables()) {
            assertThat(rows(table, BOB)).as("the test seeds " + table).isPositive();
        }

        deleteAccountAs(BOB, "USER");

        for (String table : userTables()) {
            assertThat(rows(table, BOB)).as(table).isZero();
            assertThat(rows(table, CAROL)).as(table + " of someone else").isPositive();
        }
        assertThat(jdbc.sql("SELECT id FROM app_user").query(UUID.class).list())
                .containsExactlyInAnyOrder(ADMIN, CAROL);
    }

    @Test
    void theAdministratorIsRefusedAndKeepsEverything() throws Exception {
        seedEveryTable(ADMIN);

        mvc.perform(delete("/api/account")
                        .header("Host", "localhost")
                        .with(as(ADMIN, "ADMIN"))
                        .with(csrf()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("amministratore")));

        assertThat(rows("workout", ADMIN)).isPositive();
        assertThat(jdbc.sql("SELECT count(*) FROM app_user").query(Long.class).single())
                .isEqualTo(3);
    }

    @Test
    void withoutTheCsrfTokenNothingIsDeleted() throws Exception {
        mvc.perform(delete("/api/account").header("Host", "localhost").with(as(BOB, "USER")))
                .andExpect(status().isForbidden());

        assertThat(jdbc.sql("SELECT count(*) FROM app_user").query(Long.class).single())
                .isEqualTo(3);
    }

    private ResultActions reset(UUID id, String role, String body) throws Exception {
        return mvc.perform(post("/api/account/reset")
                .header("Host", "localhost")
                .with(as(id, role))
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    @Test
    void startingOverEmptiesOnlyTheOwnDataAndKeepsTheAccountTheAdministratorsToo() throws Exception {
        seedEveryTable(ADMIN);
        seedEveryTable(CAROL);

        reset(ADMIN, "ADMIN", "{\"confirm\": \"CANCELLA\"}").andExpect(status().isNoContent());

        for (String table : userTables()) {
            assertThat(rows(table, ADMIN)).as(table).isZero();
            assertThat(rows(table, CAROL)).as(table + " of someone else").isPositive();
        }
        assertThat(jdbc.sql("SELECT id FROM app_user").query(UUID.class).list())
                .containsExactlyInAnyOrder(ADMIN, BOB, CAROL);
        mvc.perform(get("/api/workouts").header("Host", "localhost").with(as(ADMIN, "ADMIN")))
                .andExpect(status().isOk());
    }

    @Test
    void startingOverKeepsThePublicExercisesTheOthersReadButNotTheOwnOnes() throws Exception {
        for (String row : List.of("public:false", "mine:true")) {
            String[] exercise = row.split(":");
            jdbc.sql("INSERT INTO hevy_resource_raw (user_id, kind, hevy_id, payload, synced_at)"
                            + " VALUES (?, 'EXERCISE_TEMPLATE', ?, ?::jsonb, now())")
                    .params(ADMIN, exercise[0], "{\"is_custom\": " + exercise[1] + "}")
                    .update();
        }

        reset(ADMIN, "ADMIN", "{\"confirm\": \"CANCELLA\"}").andExpect(status().isNoContent());

        assertThat(jdbc.sql("SELECT hevy_id FROM hevy_resource_raw WHERE user_id = ?")
                        .param(ADMIN)
                        .query(String.class)
                        .list())
                .containsExactly("public");
    }

    private boolean empty(UUID id) throws Exception {
        return mvc.perform(get("/api/account/data").header("Host", "localhost").with(as(id, "USER")))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString()
                .contains("true");
    }

    @Test
    void anyDataAtAllMakesTheAccountNotEmpty() throws Exception {
        jdbc.sql("INSERT INTO hevy_resource_raw (user_id, kind, hevy_id, payload, synced_at)"
                        + " VALUES (?, 'EXERCISE_TEMPLATE', 'e', '{}', now())")
                .param(BOB)
                .update();
        assertThat(empty(BOB)).as("public exercises only").isTrue();

        jdbc.sql("INSERT INTO run (user_id, id, date, kind, duration_seconds)"
                        + " VALUES (?, gen_random_uuid(), current_date, 'EASY', 60)")
                .param(BOB)
                .update();

        assertThat(empty(BOB)).isFalse();
        assertThat(empty(CAROL)).isTrue();
    }

    @Test
    void startingOverWaitsForASynchronizationUnderWay() throws Exception {
        seedEveryTable(ADMIN);
        CompletableFuture<Void> reset;
        CountDownLatch release = new CountDownLatch(1);
        CountDownLatch held = new CountDownLatch(1);
        CompletableFuture<Void> sync = CompletableFuture.runAsync(() -> hevySync.exclusively(() -> {
            held.countDown();
            try {
                release.await();
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }));
        held.await();
        reset = CompletableFuture.runAsync(() -> {
            try {
                reset(ADMIN, "ADMIN", "{\"confirm\": \"CANCELLA\"}").andExpect(status().isNoContent());
            } catch (Exception e) {
                throw new IllegalStateException(e);
            }
        });

        assertThatThrownBy(() -> reset.get(1, TimeUnit.SECONDS)).isInstanceOf(TimeoutException.class);
        assertThat(rows("hevy_sync_state", ADMIN)).isPositive();
        release.countDown();
        sync.get(10, TimeUnit.SECONDS);
        reset.get(10, TimeUnit.SECONDS);
        assertThat(rows("hevy_sync_state", ADMIN)).isZero();
    }

    @Test
    void startingOverNeedsTheExactWordAndTheCsrfToken() throws Exception {
        seedEveryTable(BOB);

        for (String body : List.of("{}", "{\"confirm\": \"cancella\"}", "{\"confirm\": \"SI\"}")) {
            reset(BOB, "USER", body).andExpect(status().isBadRequest());
        }
        mvc.perform(post("/api/account/reset")
                        .header("Host", "localhost")
                        .with(as(BOB, "USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"confirm\": \"CANCELLA\"}"))
                .andExpect(status().isForbidden());

        for (String table : userTables()) {
            assertThat(rows(table, BOB)).as(table).isPositive();
        }
    }

    @Test
    void theExportHoldsEveryTableOfThePersonAndNothingOfAnybodyElse() throws Exception {
        seedEveryTable(BOB);
        seedEveryTable(CAROL);

        String text = mvc.perform(
                        get("/api/account/export").header("Host", "localhost").with(as(BOB, "USER")))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"ghisa-dati.json\""))
                .andReturn()
                .getResponse()
                .getContentAsString();

        JsonNode export = JsonMapper.builder().build().readTree(text);
        for (String table : userTables()) {
            assertThat(export.path(table).size()).as(table).isEqualTo((int) rows(table, BOB));
        }
        assertThat(export.path("account").path(0).path("email").asString()).isEqualTo(BOB + "@example.com");
        assertThat(text).doesNotContain(CAROL.toString());
    }

    @Test
    void theSessionThatDeletesIsClosedAndOtherSessionsCanNeitherReadNorWrite() throws Exception {
        MockHttpSession here = new MockHttpSession();
        MockHttpSession elsewhere = new MockHttpSession();

        mvc.perform(delete("/api/account")
                        .header("Host", "localhost")
                        .session(here)
                        .with(as(BOB, "USER"))
                        .with(csrf()))
                .andExpect(status().isNoContent());
        assertThat(here.isInvalid()).isTrue();

        mvc.perform(get("/api/workouts")
                        .header("Host", "localhost")
                        .session(elsewhere)
                        .with(as(BOB, "USER")))
                .andExpect(status().isUnauthorized());
        assertThat(elsewhere.isInvalid()).isTrue();
        mvc.perform(put("/api/workouts/" + UUID.randomUUID())
                        .header("Host", "localhost")
                        .with(as(BOB, "USER"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                        {"title": "Prova", "startTime": "2026-11-09T18:00:00Z", "endTime": "2026-11-09T19:00:00Z", "sets": [
                          {"exerciseIndex": 0, "templateId": "t", "exerciseTitle": "Squat", "setIndex": 0, "type": "normal"}]}
                        """))
                .andExpect(status().isUnauthorized());
        assertThat(rows("workout", BOB)).isZero();
    }
}
