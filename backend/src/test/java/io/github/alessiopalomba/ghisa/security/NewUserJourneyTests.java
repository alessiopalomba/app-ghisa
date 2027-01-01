package io.github.alessiopalomba.ghisa.security;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** Someone who just signed up has no Hevy: they can still make a routine, train and see their history. */
@SpringBootTest(
        properties = {
            "ghisa.security.login=true",
            "ghisa.security.google-client-id=test-id",
            "ghisa.security.google-client-secret=test-secret",
            "ghisa.limits.workouts=1",
            "ghisa.limits.meal-entries=1"
        })
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class NewUserJourneyTests {

    private static final UUID OWNER = UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID NEWCOMER = UUID.fromString("00000000-0000-0000-0000-0000000000d4");

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcClient jdbc;

    @BeforeEach
    void theOwnerHasSyncedAndSomeoneJustSignedUp() {
        jdbc.sql("DELETE FROM workout").update();
        jdbc.sql("DELETE FROM meal_entry").update();
        jdbc.sql("DELETE FROM own_routine").update();
        jdbc.sql("DELETE FROM hevy_resource_raw").update();
        jdbc.sql("DELETE FROM app_user").update();
        jdbc.sql("INSERT INTO app_user (id, email, role, created_at) VALUES (?, 'new@example.com', 'USER', now())")
                .param(NEWCOMER)
                .update();
        template(OWNER, "T1", "Bench Press", false);
        template(OWNER, "T2", "My secret exercise", true);
        resource(OWNER, "ROUTINE", "r-owner", "{\"id\": \"r-owner\", \"title\": \"Owner\", \"exercises\": []}");
    }

    private void template(UUID user, String id, String title, boolean custom) {
        resource(
                user,
                "EXERCISE_TEMPLATE",
                id,
                "{\"id\": \"" + id + "\", \"title\": \"" + title
                        + "\", \"type\": \"weight_reps\", \"primary_muscle_group\": \"chest\", \"is_custom\": " + custom
                        + "}");
    }

    private void resource(UUID user, String kind, String id, String json) {
        jdbc.sql(
                        "INSERT INTO hevy_resource_raw (user_id, kind, hevy_id, payload, synced_at) VALUES (?, ?, ?, CAST(? AS jsonb), now())")
                .params(user, kind, id, json)
                .update();
    }

    private static MockHttpServletRequestBuilder asNewcomer(MockHttpServletRequestBuilder request) {
        OidcIdToken token = OidcIdToken.withTokenValue("t")
                .subject("s")
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(60))
                .claim("email", "new@example.com")
                .build();
        GhisaOidcUser user =
                new GhisaOidcUser(List.of(new SimpleGrantedAuthority("ROLE_USER")), token, null, "email", NEWCOMER);
        return request.header("Host", "localhost")
                .with(csrf())
                .with(authentication(new TestingAuthenticationToken(user, "n", "ROLE_USER")));
    }

    @Test
    void theCatalogueIsTheOwnersWithoutTheCustomExercisesAndNothingElseOfTheirs() throws Exception {
        mvc.perform(asNewcomer(get("/api/exercise-templates")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(!(@.id =~ /gx-.*/))].id").value("T1"));
        for (String list :
                new String[] {"/api/routines", "/api/workouts", "/api/routine-folders", "/api/measurements"}) {
            mvc.perform(asNewcomer(get(list)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.length()").value(0));
        }
    }

    @Test
    void theStarterProgrammeIsForEveryoneNotOnlyTheAdministrator() throws Exception {
        mvc.perform(asNewcomer(post("/api/plan-start/starter"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.days.length()").value(3));
    }

    @Test
    void whoHasTemplatesOfTheirOwnSeesThoseAndNotTheOwners() throws Exception {
        template(NEWCOMER, "N1", "Mine", true);

        mvc.perform(asNewcomer(get("/api/exercise-templates")))
                .andExpect(jsonPath("$[?(!(@.id =~ /gx-.*/))].id").value("N1"));
    }

    @Test
    void atTheCeilingNothingNewIsKeptButWhatIsThereCanStillBeChanged() throws Exception {
        String first = "/api/workouts/" + UUID.randomUUID();
        String body = """
                {"title": "Spinta", "startTime": "2026-11-09T18:00:00Z", "endTime": "2026-11-09T19:00:00Z", "sets": [
                  {"exerciseIndex": 0, "templateId": "T1", "exerciseTitle": "Bench Press", "setIndex": 0, "type": "normal"}]}
                """;
        mvc.perform(asNewcomer(put(first))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk());

        mvc.perform(asNewcomer(put("/api/workouts/" + UUID.randomUUID()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(
                        jsonPath("$.message").value(org.hamcrest.Matchers.containsString("limite di 1 allenamenti")));
        mvc.perform(asNewcomer(put(first))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk());
    }

    @Test
    void aBodyOverTheLimitIsRefused() throws Exception {
        mvc.perform(asNewcomer(put("/api/workouts/" + UUID.randomUUID()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("x".repeat(1_100_000)))
                .andExpect(status().is(413));
    }

    @Test
    void theyMakeARoutineTrainAndSeeTheirHistory() throws Exception {
        String routine = "/api/own-routines/" + UUID.randomUUID();
        mvc.perform(asNewcomer(put(routine))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                {"title": "Spinta", "exercises": [{"templateId": "T1", "title": "Bench Press",
                  "sets": [{"type": "normal", "weightKg": 40, "reps": 8}]}]}
                """))
                .andExpect(status().isOk());
        mvc.perform(asNewcomer(put("/api/workouts/" + UUID.randomUUID()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                {"title": "Spinta", "startTime": "2026-11-09T18:00:00Z", "endTime": "2026-11-09T19:00:00Z", "sets": [
                  {"exerciseIndex": 0, "templateId": "T1", "exerciseTitle": "Bench Press", "setIndex": 0, "type": "normal",
                   "weightKg": 40, "reps": 8}]}
                """))
                .andExpect(status().isOk());

        mvc.perform(asNewcomer(get("/api/own-routines")))
                .andExpect(jsonPath("$.length()").value(1));
        mvc.perform(asNewcomer(get("/api/workouts")))
                .andExpect(jsonPath("$.length()").value(1));
        mvc.perform(asNewcomer(get("/api/exercises")))
                .andExpect(jsonPath("$[0].templateId").value("T1"));
        mvc.perform(asNewcomer(get("/api/exercises/T1"))).andExpect(status().isOk());
        for (String page : new String[] {"/api/summary", "/api/overview", "/api/muscles", "/api/last-sets"}) {
            mvc.perform(asNewcomer(get(page))).andExpect(status().isOk());
        }
    }
}
