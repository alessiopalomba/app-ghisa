package io.github.alessiopalomba.ghisa.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import io.github.alessiopalomba.ghisa.model.dto.profile.HealthDayDto;
import io.github.alessiopalomba.ghisa.service.profile.HealthDayService;
import java.time.Instant;
import java.time.LocalDate;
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
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.json.JsonMapper;

/** The personal access key for the iPhone shortcut (ADR 0041): what it opens, and above all what it does not. */
@SpringBootTest(
        properties = {
            "ghisa.security.login=true",
            "ghisa.security.google-client-id=test-id",
            "ghisa.security.google-client-secret=test-secret",
            "ghisa.limits.health-days=3"
        })
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class HealthSyncTests {

    private static final UUID ALICE = UUID.fromString("00000000-0000-0000-0000-0000000000a1");
    private static final UUID BOB = UUID.fromString("00000000-0000-0000-0000-0000000000b2");
    private static final LocalDate YESTERDAY = LocalDate.now().minusDays(1);

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private HealthDayService days;

    @BeforeEach
    void cleanTables() {
        for (String table : List.of("health_token", "health_day", "workout_set", "workout", "app_user")) {
            jdbc.sql("DELETE FROM " + table).update();
        }
        for (UUID id : new UUID[] {ALICE, BOB}) {
            jdbc.sql("INSERT INTO app_user (id, email, role, created_at) VALUES (?, ?, 'USER', now())")
                    .params(id, id + "@example.com")
                    .update();
        }
    }

    private static RequestPostProcessor as(UUID id) {
        OidcIdToken token = OidcIdToken.withTokenValue("t")
                .subject("s-" + id)
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(60))
                .claim("email", id + "@example.com")
                .build();
        GhisaOidcUser user =
                new GhisaOidcUser(List.of(new SimpleGrantedAuthority("ROLE_USER")), token, null, "email", id);
        return authentication(new TestingAuthenticationToken(user, "n", "ROLE_USER"));
    }

    private String newKey(UUID user) throws Exception {
        String body = mvc.perform(post("/api/health/key")
                        .header("Host", "localhost")
                        .with(as(user))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        return JsonMapper.builder().build().readTree(body).path("key").asString();
    }

    private org.springframework.test.web.servlet.ResultActions send(String key, String body) throws Exception {
        return mvc.perform(post("/api/health-sync")
                .header("Host", "localhost")
                .header("Authorization", "Bearer " + key)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    private org.springframework.test.web.servlet.ResultActions read(String key) throws Exception {
        return mvc.perform(
                get("/api/health-sync").header("Host", "localhost").header("Authorization", "Bearer " + key));
    }

    private static String day(LocalDate date, String fields) {
        return "{\"days\":[{\"date\":\"" + date + "\"" + fields + "}]}";
    }

    @Test
    void onlyTheHashIsStoredAndTheKeyIsLongAndRandom() throws Exception {
        String key = newKey(ALICE);

        assertThat(key).hasSize(43);
        assertThat(jdbc.sql("SELECT token_hash FROM health_token")
                        .query(String.class)
                        .single())
                .hasSize(64)
                .isNotEqualTo(key);
        mvc.perform(get("/api/account/export").header("Host", "localhost").with(as(ALICE)))
                .andExpect(content()
                        .string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("token_hash"))));
    }

    @Test
    void aPlainUserAddsTheirOwnWeightButTheKeyCannot() throws Exception {
        String key = newKey(ALICE);
        mvc.perform(post("/api/body-weight")
                        .header("Host", "localhost")
                        .with(as(ALICE))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"weightKg\":72.5}"))
                .andExpect(status().isNoContent());
        mvc.perform(post("/api/body-weight")
                        .header("Host", "localhost")
                        .header("Authorization", "Bearer " + key)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"weightKg\":90}"))
                .andExpect(status().isUnauthorized());

        assertThat(jdbc.sql("SELECT user_id FROM health_day WHERE weight_kg = 72.5")
                        .query(UUID.class)
                        .list())
                .containsExactly(ALICE);
        mvc.perform(get("/api/measurements").header("Host", "localhost").with(as(BOB)))
                .andExpect(content().json("[]"));
    }

    @Test
    void acceptsCommaDecimalsAndRepeatsWithoutDoubling() throws Exception {
        String key = newKey(ALICE);
        String body = day(YESTERDAY, ",\"weightKg\":\"72,5\",\"sleepMinutes\":\"430,4\"");

        send(key, body).andExpect(status().isOk()).andExpect(jsonPath("$.saved").value(1));
        send(key, body).andExpect(status().isOk());
        send(key, day(YESTERDAY, ",\"weightKg\":\"\",\"sleepMinutes\":400")).andExpect(status().isOk());

        assertThat(jdbc.sql("SELECT count(*) FROM health_day").query(Long.class).single())
                .isEqualTo(1);
        mvc.perform(get("/api/health/summary").header("Host", "localhost").with(as(ALICE)))
                .andExpect(jsonPath("$.weight.weightKg").value(72.5))
                .andExpect(jsonPath("$.nights[0].sleepMinutes").value(400));
        mvc.perform(get("/api/measurements").header("Host", "localhost").with(as(ALICE)))
                .andExpect(jsonPath("$[0].values.weight_kg").value(72.5));
    }

    @Test
    void refusesWhatIsOutOfBounds() throws Exception {
        String key = newKey(ALICE);

        send(key, day(LocalDate.now().plusDays(2), ",\"weightKg\":70")).andExpect(status().isBadRequest());
        send(key, day(YESTERDAY, ",\"weightKg\":700")).andExpect(status().isBadRequest());
        send(key, day(YESTERDAY, ",\"sleepMinutes\":2000")).andExpect(status().isBadRequest());
        send(key, day(YESTERDAY, ",\"weightKg\":\"72,5 kg\"")).andExpect(status().isBadRequest());
        String many =
                "{\"days\":[" + "{\"date\":\"" + YESTERDAY + "\"},".repeat(62) + "{\"date\":\"" + YESTERDAY + "\"}]}";
        send(key, many).andExpect(status().isBadRequest());
        send(key, "not json").andExpect(status().isBadRequest());
        // 4294967726 cast to int is 430.
        send(key, day(YESTERDAY, ",\"sleepMinutes\":4294967726")).andExpect(status().isBadRequest());
    }

    @Test
    void aWrongOrMissingOrRevokedKeyGets401() throws Exception {
        String key = newKey(ALICE);

        mvc.perform(get("/api/health-sync").header("Host", "localhost")).andExpect(status().isUnauthorized());
        read("wrong").andExpect(status().isUnauthorized());
        read(key).andExpect(status().isOk());
        mvc.perform(get("/api/health-sync").header("Host", "evil.example").header("Authorization", "Bearer " + key))
                .andExpect(status().isForbidden());

        mvc.perform(delete("/api/health/key")
                        .header("Host", "localhost")
                        .with(as(ALICE))
                        .with(csrf()))
                .andExpect(status().isNoContent());

        read(key).andExpect(status().isUnauthorized());
        send(key, day(YESTERDAY, ",\"weightKg\":70")).andExpect(status().isUnauthorized());
    }

    @Test
    void aNewKeyReplacesTheOldOne() throws Exception {
        String old = newKey(ALICE);
        String next = newKey(ALICE);

        read(old).andExpect(status().isUnauthorized());
        read(next).andExpect(status().isOk());
    }

    @Test
    void aSessionDoesNotOpenTheKeysDoor() throws Exception {
        mvc.perform(get("/api/health-sync").header("Host", "localhost").with(request -> request))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void aWriteWithoutTheKeyIs401AndOpensNoSession() throws Exception {
        var result = mvc.perform(post("/api/health-sync")
                        .header("Host", "localhost")
                        .with(as(ALICE))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(day(YESTERDAY, ",\"weightKg\":70")))
                .andExpect(status().isUnauthorized())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie()
                        .doesNotExist("XSRF-TOKEN"))
                .andReturn();

        assertThat(result.getRequest().getSession(false)).isNull();
        assertThat(jdbc.sql("SELECT count(*) FROM health_day").query(Long.class).single())
                .isZero();
    }

    @Test
    void oneRequestCannotPassTheRowLimit() throws Exception {
        String key = newKey(ALICE);
        String four = java.util.stream.IntStream.range(1, 5)
                .mapToObj(n -> "{\"date\":\"" + LocalDate.now().minusDays(n) + "\",\"weightKg\":70}")
                .collect(java.util.stream.Collectors.joining(",", "{\"days\":[", "]}"));

        send(key, four).andExpect(status().isBadRequest());

        assertThat(jdbc.sql("SELECT count(*) FROM health_day").query(Long.class).single())
                .isZero();
    }

    @Test
    void aRequestStillRunningWithTheReplacedKeyWritesNothing() throws Exception {
        newKey(ALICE);
        String old = jdbc.sql("SELECT token_hash FROM health_token")
                .query(String.class)
                .single();
        newKey(ALICE);

        SecurityContextHolder.getContext()
                .setAuthentication(new TestingAuthenticationToken(new TokenUser(ALICE, old), null));
        try {
            List<HealthDayDto> day = List.of(new HealthDayDto(YESTERDAY, 70.0, null));
            assertThatThrownBy(() -> days.save(day, LocalDate.now())).isInstanceOf(AccessDeniedException.class);
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void theKeyOpensNothingElse() throws Exception {
        String key = newKey(ALICE);

        for (String path : List.of(
                "/api/health/key",
                "/api/health/summary",
                "/api/account/export",
                "/api/me",
                "/api/profile",
                "/api/measurements",
                "/api/workouts/export")) {
            mvc.perform(get(path).header("Host", "localhost").header("Authorization", "Bearer " + key))
                    .andExpect(status().isUnauthorized());
        }
        // Without a session there is no anti-forgery token either: a write is refused before anything runs.
        mvc.perform(put("/api/profile")
                        .header("Host", "localhost")
                        .header("Authorization", "Bearer " + key)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/api/account").header("Host", "localhost").header("Authorization", "Bearer " + key))
                .andExpect(status().isForbidden());
        assertThat(jdbc.sql("SELECT count(*) FROM app_user").query(Long.class).single())
                .isEqualTo(2);
    }

    @Test
    void oneKeyNeverSeesOrTouchesTheOtherPerson() throws Exception {
        String alice = newKey(ALICE);
        String bob = newKey(BOB);
        mvc.perform(put("/api/workouts/00000000-0000-0000-0000-000000000040")
                        .header("Host", "localhost")
                        .with(as(BOB))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title": "Di Bob", "startTime": "%sT18:00:00Z", "endTime": "%sT19:00:00Z", "sets": [
                                  {"exerciseIndex": 0, "templateId": "gx-barbell-squat", "exerciseTitle": "Squat", "setIndex": 0,
                                   "type": "normal"}]}
                                """.formatted(YESTERDAY, YESTERDAY)))
                .andExpect(status().isOk());
        send(bob, day(YESTERDAY, ",\"weightKg\":90")).andExpect(status().isOk());

        read(bob).andExpect(jsonPath("$.workouts[0].title").value("Di Bob"));
        read(alice)
                .andExpect(jsonPath("$.workouts.length()").value(0))
                .andExpect(jsonPath("$.weights.length()").value(0));
        send(alice, day(YESTERDAY, ",\"weightKg\":60")).andExpect(status().isOk());
        assertThat(jdbc.sql("SELECT weight_kg FROM health_day WHERE user_id = ?")
                        .param(BOB)
                        .query(Double.class)
                        .single())
                .isEqualTo(90);
    }

    @Test
    void resetAndDeletionRevokeTheKey() throws Exception {
        String alice = newKey(ALICE);
        String bob = newKey(BOB);

        mvc.perform(post("/api/account/reset")
                        .header("Host", "localhost")
                        .with(as(ALICE))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"confirm\":\"CANCELLA\"}"))
                .andExpect(status().isNoContent());
        mvc.perform(delete("/api/account")
                        .header("Host", "localhost")
                        .with(as(BOB))
                        .with(csrf()))
                .andExpect(status().isNoContent());

        read(alice).andExpect(status().isUnauthorized());
        read(bob).andExpect(status().isUnauthorized());
    }
}
