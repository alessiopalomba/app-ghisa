package io.github.alessiopalomba.ghisa.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.service.PlanService;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Proposals and their confirmation (ADR 0035) end to end against a real Postgres. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class LinkedChangeControllerTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String SESSION = "77777777-7777-7777-7777-777777777777";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private PlanService plans;

    @BeforeEach
    void empty() {
        for (String table : new String[] {
            "weekly_session",
            "athlete_profile",
            "nutrition_goal",
            "wake_time",
            "meal_time",
            "plan_phase",
            "training_plan"
        }) {
            jdbc.sql("DELETE FROM " + table).update();
        }
    }

    @Test
    void aNullAmongTheInjuryMusclesIsABadRequest() throws Exception {
        assertThat(sendJson(post("/api/linked-changes"), "{\"kind\": \"INJURY\", \"injuryMuscles\": [null]}")
                        .getStatus())
                .isEqualTo(400);
    }

    @Test
    void nothingIsWrittenUntilConfirmedAndThenOnlyWhatWasShown() throws Exception {
        read(sendJson(put("/api/day-times"), "{\"wakeTime\": \"06:00\", \"meals\": []}"));
        read(sendJson(
                put("/api/week/schedule"),
                "{\"sessions\": [{\"id\": \"" + SESSION
                        + "\", \"weekday\": null, \"time\": \"07:00\", \"kind\": \"MORNING\"}]}"));
        String change = "{\"kind\": \"DAY_TIMES\", \"dayTimes\": {\"wakeTime\": \"07:00\", \"meals\": []}}";

        JsonNode items = read(sendJson(post("/api/linked-changes"), change)).path("items");

        assertThat(items).hasSize(1);
        assertThat(items.get(0).path("to").asString()).isEqualTo("06:00");
        assertThat(time()).startsWith("07:00");

        String stale = "{\"change\": " + change + ", \"id\": \"morning:" + SESSION
                + "\", \"from\": \"07:00\", \"to\": \"05:00\"}";
        assertThat(sendJson(post("/api/linked-changes/apply"), stale).getStatus())
                .isEqualTo(404);
        String apply = stale.replace("05:00", "06:00");
        // The same new value, but what it would replace is not what was shown.
        String changed = apply.replace("\"from\": \"07:00\"", "\"from\": \"06:45\"");
        assertThat(sendJson(post("/api/linked-changes/apply"), changed).getStatus())
                .isEqualTo(404);
        assertThat(time()).startsWith("07:00");
        assertThat(read(sendJson(post("/api/linked-changes/apply"), apply)).path("items"))
                .isEmpty();
        assertThat(time()).startsWith("06:00");
    }

    @Test
    void theWeeklyGoalTheProfileAndTheActivityAreWrittenOneByOne() throws Exception {
        read(sendJson(put("/api/profile"), "{\"daysPerWeek\": 2, \"equipment\": \"manubri\"}"));
        read(sendJson(
                put("/api/nutrition/goal"), "{\"goal\": \"MAINTAIN\", \"activityFactor\": 1.2, \"manualKcal\": 2500}"));
        assertThat(sendJson(
                                post("/api/plans"),
                                "{\"name\": \"P\", \"daysPerWeek\": 2, \"phases\": [{\"kind\": \"OTHER\","
                                        + " \"name\": \"A\", \"weeks\": 4}]}")
                        .getStatus())
                .isEqualTo(201);
        read(sendJson(
                put("/api/week/schedule"),
                "{\"sessions\": [{\"id\": \"" + SESSION + "\", \"weekday\": null, \"time\": \"07:00\", \"kind\":"
                        + " \"RUN\", \"runKind\": \"EASY\", \"durationSeconds\": 600}]}"));
        String change = "{\"kind\": \"SCHEDULE\", \"sessions\": []}";

        apply(change, "profile-days", "2", "7");
        apply(change, "activity", "Quasi fermo", "Molto attivo");

        assertThat(read(send(get("/api/profile"))).path("daysPerWeek").asInt()).isEqualTo(7);
        assertThat(read(send(get("/api/profile"))).path("equipment").asString()).isEqualTo("manubri");
        JsonNode goal = read(send(get("/api/nutrition/goal"))).path("goal");
        assertThat(goal.path("activityFactor").asDouble()).isEqualTo(1.725);
        assertThat(goal.path("manualKcal").asInt()).isEqualTo(2500);

        apply(
                "{\"kind\": \"PROFILE\", \"profile\": {\"daysPerWeek\": 2}}",
                "plan-days",
                "2 allenamenti",
                "6 allenamenti");
        assertThat(read(send(get("/api/plans/active"))).path("daysPerWeek").asInt())
                .isEqualTo(6);
        assertThatThrownBy(() -> plans.setDaysPerWeek(7)).isInstanceOf(InvalidRequestException.class);
    }

    @Test
    void aManualValueIsGivenBackToTheComputation() throws Exception {
        read(sendJson(put("/api/profile"), "{\"sex\": \"MALE\", \"birthYear\": 1990, \"heightCm\": 180}"));
        read(sendJson(
                put("/api/nutrition/goal"),
                "{\"goal\": \"MAINTAIN\", \"activityFactor\": 1.55, \"weightKg\": 80, \"manualKcal\": 3500}"));
        String change = "{\"kind\": \"PROFILE\", \"profile\": {\"sex\": \"MALE\", \"birthYear\": 1990,"
                + " \"heightCm\": 170}}";
        String to = read(sendJson(post("/api/linked-changes"), change))
                .path("items")
                .get(0)
                .path("to")
                .asString();

        apply(change, "manual:kcal", "3500 kcal", to);

        assertThat(read(send(get("/api/nutrition/goal")))
                        .path("goal")
                        .path("manualKcal")
                        .isNull())
                .isTrue();
    }

    @Test
    void aDeletedRoutineLeavesTheProgramAndHandsOverTheNextChange() throws Exception {
        read(
                sendJson(
                        put("/api/week/schedule"),
                        "{\"sessions\": [{\"id\": \"" + SESSION
                                + "\", \"weekday\": 1, \"time\": \"18:00\", \"kind\": \"ROUTINE\", \"routineId\": \"gone\"}]}"));

        JsonNode answer = apply(
                "{\"kind\": \"ROUTINE_DELETED\", \"routineId\": \"gone\"}",
                "gone:" + SESSION,
                "Scheda eliminata",
                "Nessuna sessione");

        assertThat(answer.path("followUp").path("kind").asString()).isEqualTo("SCHEDULE");
        assertThat(answer.path("followUp").path("sessions")).hasSize(1);
        assertThat(read(send(get("/api/week/schedule"))).path("sessions")).isEmpty();
    }

    @Test
    void badRequestsAreRefused() throws Exception {
        assertThat(sendJson(post("/api/linked-changes"), "{}").getStatus()).isEqualTo(400);
        assertThat(sendJson(post("/api/linked-changes/apply"), "{}").getStatus())
                .isEqualTo(400);
        assertThat(sendJson(post("/api/linked-changes"), "{\"kind\": \"INJURY\", \"injuryId\": \"x\"}")
                        .getStatus())
                .isEqualTo(400);
        assertThat(sendJson(post("/api/linked-changes"), "{\"kind\": \"SCHEDULE\", \"sessions\": [null]}")
                        .getStatus())
                .isEqualTo(400);
    }

    private JsonNode apply(String change, String id, String from, String to) throws Exception {
        return read(sendJson(
                post("/api/linked-changes/apply"),
                "{\"change\": " + change + ", \"id\": \"" + id + "\", \"from\": \"" + from + "\", \"to\": \"" + to
                        + "\"}"));
    }

    private String time() throws Exception {
        return read(send(get("/api/week/schedule")))
                .path("sessions")
                .get(0)
                .path("time")
                .asString();
    }

    private MockHttpServletResponse sendJson(MockHttpServletRequestBuilder request, String body) throws Exception {
        return send(request.contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private MockHttpServletResponse send(MockHttpServletRequestBuilder request) throws Exception {
        return mvc.perform(request.header("Host", "localhost").with(csrf()))
                .andReturn()
                .getResponse();
    }

    private static JsonNode read(MockHttpServletResponse response) throws Exception {
        assertThat(response.getStatus()).isEqualTo(200);
        return JSON.readTree(response.getContentAsString(StandardCharsets.UTF_8));
    }
}
