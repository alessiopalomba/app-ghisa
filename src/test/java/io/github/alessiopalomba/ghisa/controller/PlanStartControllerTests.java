package io.github.alessiopalomba.ghisa.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneId;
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

/** From the plan to the calendar, and moving one session (ADR 0039), against a real Postgres. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class PlanStartControllerTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final ZoneId ZONE = ZoneId.of("Europe/Rome");
    private static final String FIRST = "11111111-1111-1111-1111-111111111111";
    private static final String SECOND = "22222222-2222-2222-2222-222222222222";
    private static final String MORNING = "33333333-3333-3333-3333-333333333333";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcClient jdbc;

    private final LocalDate today = LocalDate.now(ZONE);

    @BeforeEach
    void empty() {
        for (String table : new String[] {
            "weekly_session", "session_choice", "plan_phase", "training_plan", "own_routine", "workout"
        }) {
            jdbc.sql("DELETE FROM " + table
                            + (table.equals("own_routine") || table.equals("workout") ? " CASCADE" : ""))
                    .update();
        }
    }

    private static String routine(String id, String title) {
        return "{\"id\": \"" + id + "\", \"title\": \"" + title + "\", \"exercises\": [{\"templateId\": \"t\","
                + " \"title\": \"Squat\", \"sets\": [{\"type\": \"normal\", \"reps\": 8}]}]}";
    }

    private static String confirm(String routines, String weekdays) {
        return "{\"plan\": {\"name\": \"Anno\", \"daysPerWeek\": 3, \"phases\": [{\"kind\": \"ACCUMULATION\","
                + " \"name\": \"Volume\", \"weeks\": 4}]}, \"routines\": [" + routines + "], \"weekdays\": "
                + weekdays + ", \"time\": \"18:00\"}";
    }

    @Test
    void oneConfirmSavesEverythingAndSendingItAgainAddsNothing() throws Exception {
        read(send(
                put("/api/week/schedule"),
                "{\"sessions\": [{\"id\": \"" + MORNING + "\", \"time\": \"07:00\", \"kind\": \"MORNING\"}]}"));
        String body = confirm(routine(FIRST, "A") + "," + routine(SECOND, "B"), "[1, 3, 5]");

        read(send(post("/api/plan-start?zone=Europe/Rome"), body));
        JsonNode plan = read(send(post("/api/plan-start?zone=Europe/Rome"), body));

        assertThat(count("training_plan")).isEqualTo(1);
        assertThat(count("own_routine")).isEqualTo(2);
        assertThat(plan.path("phases").get(0).path("routineIds")).hasSize(2);
        assertThat(count("weekly_session")).isEqualTo(4);
        JsonNode sessions = read(mvc(get("/api/week/schedule"))).path("sessions");
        assertThat(sessions)
                .extracting(s -> s.path("routineId").asString(""))
                .containsExactly("", FIRST, SECOND, FIRST);
    }

    @Test
    void aRefusedConfirmWritesNothing() throws Exception {
        // The second routine has no title: the first one, the plan and the phase go back with it.
        String body = confirm(routine(FIRST, "A") + "," + routine(SECOND, ""), "[1, 3]");
        assertThat(send(post("/api/plan-start"), body).getStatus()).isEqualTo(400);
        // Fewer days than routines: refused after the routines were written.
        String few = confirm(routine(FIRST, "A") + "," + routine(SECOND, "B"), "[1]");
        assertThat(send(post("/api/plan-start"), few).getStatus()).isEqualTo(400);

        assertThat(count("training_plan") + count("plan_phase") + count("own_routine") + count("weekly_session"))
                .isZero();
    }

    @Test
    void theWeeksCountFromTheFirstWorkout() throws Exception {
        read(send(post("/api/plan-start"), confirm(routine(FIRST, "A"), "[]")));
        jdbc.sql("UPDATE training_plan SET starts_on = starts_on - 20").update();

        JsonNode waiting = read(mvc(get("/api/plans/active"))).path("phases").get(0);
        assertThat(waiting.path("startsOn").asString()).isEqualTo(today.toString());

        jdbc.sql(
                        "INSERT INTO workout (user_id, id, title, start_time, end_time)"
                                + " SELECT user_id, gen_random_uuid(), 'A', now() - interval '3 days', now() FROM training_plan")
                .update();
        JsonNode begun = read(mvc(get("/api/plans/active"))).path("phases").get(0);
        assertThat(begun.path("startsOn").asString())
                .isEqualTo(today.minusDays(3).toString());
        assertThat(begun.path("endsOn").asString()).isEqualTo(today.plusDays(24).toString());
    }

    @Test
    void oneSessionMovesToAnotherDayAndComesBack() throws Exception {
        int weekday = today.getDayOfWeek().getValue();
        read(send(post("/api/plan-start?zone=Europe/Rome"), confirm(routine(FIRST, "A"), "[" + weekday + "]")));
        String id = read(mvc(get("/api/week/schedule")))
                .path("sessions")
                .get(0)
                .path("id")
                .asString();
        String move = "/api/week/days/" + today + "/" + id + "/move?zone=Europe/Rome";

        assertThat(send(put(move), to(today.plusDays(7), "18:00")).getStatus()).isEqualTo(400);
        assertThat(send(put(move), to(today.minusDays(1), "18:00")).getStatus()).isEqualTo(400);
        assertThat(send(put(move), to(today.plusDays(1), "07:30")).getStatus()).isEqualTo(204);
        JsonNode moved = items(today.plusDays(1));
        assertThat(moved).hasSize(1);
        assertThat(moved.get(0).path("movedFrom").asString()).isEqualTo(today.toString());
        assertThat(moved.get(0).path("session").path("time").asString()).startsWith("07:30");
        assertThat(items(today)).isEmpty();

        assertThat(send(put(move), to(today, "18:00")).getStatus()).isEqualTo(204);
        assertThat(items(today)).hasSize(1);
        assertThat(items(today.plusDays(1))).isEmpty();
    }

    private static String to(LocalDate day, String time) {
        return "{\"on\": \"" + day + "\", \"time\": \"" + time + "\"}";
    }

    private JsonNode items(LocalDate day) throws Exception {
        var found = JSON.createArrayNode();
        for (JsonNode item : read(mvc(get("/api/week/agenda?zone=Europe/Rome"))).path("items")) {
            if (item.path("date").asString().equals(day.toString())) {
                found.add(item);
            }
        }
        return found;
    }

    private long count(String table) {
        return jdbc.sql("SELECT count(*) FROM " + table).query(Long.class).single();
    }

    private MockHttpServletResponse mvc(MockHttpServletRequestBuilder request) throws Exception {
        return mvc.perform(request.header("Host", "localhost").with(csrf()))
                .andReturn()
                .getResponse();
    }

    private MockHttpServletResponse send(MockHttpServletRequestBuilder request, String body) throws Exception {
        return mvc(request.contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private static JsonNode read(MockHttpServletResponse response) throws Exception {
        String body = response.getContentAsString(StandardCharsets.UTF_8);
        assertThat(response.getStatus()).as(body).isLessThan(300);
        return body.isEmpty() ? null : JSON.readTree(body);
    }
}
