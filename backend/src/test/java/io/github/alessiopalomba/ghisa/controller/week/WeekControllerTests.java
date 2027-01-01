package io.github.alessiopalomba.ghisa.controller.week;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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

/** The weekly program, morning routine and runs (ADR 0033) end to end against a real Postgres. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class WeekControllerTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final ZoneId ZONE = ZoneId.of("Europe/Rome");
    private static final String SESSION = "88888888-8888-8888-8888-888888888888";
    private static final String RUN = "99999999-9999-9999-9999-999999999999";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcClient jdbc;

    private final LocalDate today = LocalDate.now(ZONE);

    @BeforeEach
    void empty() {
        for (String table : new String[] {
            "weekly_session", "session_choice", "morning_exercise", "morning_done", "run", "daily_check"
        }) {
            jdbc.sql("DELETE FROM " + table).update();
        }
    }

    private static String morningAt(String time) {
        return "{\"sessions\": [{\"id\": \"" + SESSION + "\", \"weekday\": null, \"time\": \"" + time
                + "\", \"kind\": \"MORNING\"}]}";
    }

    @Test
    void theMorningCheckIsOneADayAndNeverInTheFuture() throws Exception {
        String check = "{\"sleep\": 2, \"energy\": 4, \"soreness\": 1, \"note\": \" male \", \"title\": \"x\"}";
        read(sendJson(put("/api/week/checks/" + today), check));
        JsonNode saved = read(sendJson(put("/api/week/checks/" + today + "?zone=Europe/Rome"), check));

        assertThat(saved.path("verdict").asString()).isEqualTo("LIGHT");
        assertThat(saved.path("reason").asString()).isNotBlank();
        assertThat(saved.path("note").asString()).isEqualTo("male");
        assertThat(count("daily_check")).isEqualTo(1);
        for (int back = 1; back <= 8; back++) {
            read(sendJson(put("/api/week/checks/" + today.minusDays(back)), check));
        }
        JsonNode recent = read(send(get("/api/week/checks")));
        assertThat(recent).hasSize(7);
        assertThat(recent.get(0).path("date").asString()).isEqualTo(today.toString());

        for (String bad : new String[] {
            "{}",
            "{\"sleep\": 0, \"energy\": 3, \"soreness\": 3}",
            "{\"sleep\": 3, \"energy\": 6, \"soreness\": 3}",
            "{\"sleep\": 3, \"energy\": 3, \"soreness\": 3, \"note\": \"" + "x".repeat(501) + "\"}"
        }) {
            assertThat(sendJson(put("/api/week/checks/" + today), bad).getStatus())
                    .isEqualTo(400);
        }
        assertThat(sendJson(put("/api/week/checks/" + today.plusDays(1)), check).getStatus())
                .isEqualTo(400);
    }

    @Test
    void theProgramIsReplacedAndItsPastVersionsStay() throws Exception {
        read(sendJson(put("/api/week/schedule"), morningAt("07:00")));
        read(sendJson(put("/api/week/schedule"), morningAt("07:15")));
        assertThat(count("weekly_session")).isEqualTo(1);

        jdbc.sql("UPDATE weekly_session SET valid_from = valid_from - 2").update();
        JsonNode saved = read(sendJson(put("/api/week/schedule"), morningAt("06:30")));

        assertThat(saved.path("sessions").get(0).path("time").asString()).startsWith("06:30");
        assertThat(count("weekly_session")).isEqualTo(2);
        JsonNode items = read(send(get("/api/week/agenda?zone=Europe/Rome"))).path("items");
        assertThat(items.get(0).path("status").asString()).isEqualTo("SKIPPED");
        assertThat(items.get(0).path("session").path("time").asString()).startsWith("07:15");

        read(sendJson(put("/api/week/schedule"), "{\"sessions\": []}"));
        assertThat(read(send(get("/api/week/schedule"))).path("sessions")).isEmpty();
        assertThat(count("weekly_session")).isEqualTo(1);
    }

    @Test
    void theMorningIsDoneOnceADayAndShowsInTheAgenda() throws Exception {
        read(sendJson(put("/api/week/schedule"), morningAt("07:00")));
        read(sendJson(
                put("/api/week/morning"),
                "{\"exercises\": [{\"name\": \"Gatto\", \"sets\": 1, \"reps\": 10},"
                        + " {\"name\": \"Plank\", \"sets\": 2, \"seconds\": 30}]}"));
        assertThat(read(send(get("/api/week/morning"))).path("exercises")).hasSize(2);

        for (int i = 0; i < 2; i++) {
            assertThat(sendJson(put("/api/week/morning/days/" + today), "{}").getStatus())
                    .isEqualTo(204);
        }

        assertThat(count("morning_done")).isEqualTo(1);
        assertThat(agendaStatus()).isEqualTo("DONE");
        assertThat(send(delete("/api/week/morning/days/" + today)).getStatus()).isEqualTo(204);
        assertThat(agendaStatus()).isEqualTo("PENDING");
    }

    @Test
    void aDayCanBeSkippedAndTakenBack() throws Exception {
        read(sendJson(put("/api/week/schedule"), morningAt("07:00")));

        String day = "/api/week/days/" + today + "/" + SESSION;
        assertThat(sendJson(put(day + "/skip"), "{}").getStatus()).isEqualTo(204);
        assertThat(agendaStatus()).isEqualTo("SKIPPED");
        assertThat(sendJson(put(day + "/recovery"), "{\"on\": null}").getStatus())
                .isEqualTo(204);
        assertThat(sendJson(put(day + "/recovery"), "{\"on\": \"" + today.minusDays(1) + "\"}")
                        .getStatus())
                .isEqualTo(400);
        assertThat(send(delete(day)).getStatus()).isEqualTo(204);
        assertThat(agendaStatus()).isEqualTo("PENDING");
        assertThat(sendJson(put("/api/week/days/" + today + "/" + RUN + "/skip"), "{}")
                        .getStatus())
                .isEqualTo(404);
    }

    @Test
    void aRunSentTwiceIsOneAndNeedsADurationOrADistance() throws Exception {
        String run = "{\"date\": \"" + today + "\", \"kind\": \"EASY\", \"durationSeconds\": 1800,"
                + " \"distanceMeters\": 5000, \"effort\": 6, \"notes\": \"\"}";
        read(sendJson(put("/api/week/runs/" + RUN), run));
        read(sendJson(put("/api/week/runs/" + RUN), run));

        assertThat(read(send(get("/api/week/runs")))).hasSize(1);
        assertThat(sendJson(put("/api/week/runs/" + RUN), "{\"date\": \"" + today + "\", \"kind\": \"EASY\"}")
                        .getStatus())
                .isEqualTo(400);
        assertThat(read(send(get("/api/week/export"))).path("runs")).hasSize(1);
        assertThat(send(delete("/api/week/runs/" + RUN)).getStatus()).isEqualTo(204);
        assertThat(send(delete("/api/week/runs/" + RUN)).getStatus()).isEqualTo(404);
    }

    @Test
    void nothingIsDoneInTheFutureAndTheMorningDaysCanBeRead() throws Exception {
        String tomorrow = today.plusDays(1).toString();
        assertThat(sendJson(
                                put("/api/week/runs/" + RUN),
                                "{\"date\": \"" + tomorrow + "\", \"kind\": \"EASY\", \"durationSeconds\": 60}")
                        .getStatus())
                .isEqualTo(400);
        assertThat(sendJson(put("/api/week/morning/days/" + tomorrow), "{}").getStatus())
                .isEqualTo(400);

        sendJson(put("/api/week/morning/days/" + today), "{}");

        assertThat(read(send(get("/api/week/morning/days"))).get(0).asString()).isEqualTo(today.toString());
    }

    @Test
    void aRoutineIdIsNeverUnlimited() throws Exception {
        String session =
                morningAt("07:00").replace("\"MORNING\"", "\"MORNING\", \"routineId\": \"" + "x".repeat(201) + "\"");

        assertThat(sendJson(put("/api/week/schedule"), session).getStatus()).isEqualTo(400);
    }

    @Test
    void whatIsNotAProgramIsRefused() throws Exception {
        assertThat(sendJson(put("/api/week/schedule"), morningAt("25:00")).getStatus())
                .isEqualTo(400);
        assertThat(sendJson(put("/api/week/schedule"), morningAt("07:00").replace("MORNING", "ROUTINE"))
                        .getStatus())
                .isEqualTo(400);
        assertThat(sendJson(put("/api/week/morning"), "{\"exercises\": [{\"name\": \"x\", \"sets\": 1}]}")
                        .getStatus())
                .isEqualTo(400);
        assertThat(send(get("/api/week/agenda?zone=Luna/Tranquillità")).getStatus())
                .isEqualTo(400);
    }

    private String agendaStatus() throws Exception {
        for (JsonNode item :
                read(send(get("/api/week/agenda?zone=Europe/Rome"))).path("items")) {
            if (item.path("date").asString().equals(today.toString())) {
                return item.path("status").asString();
            }
        }
        throw new AssertionError("nothing planned today");
    }

    private long count(String table) {
        return jdbc.sql("SELECT count(*) FROM " + table).query(Long.class).single();
    }

    private MockHttpServletResponse send(MockHttpServletRequestBuilder request) throws Exception {
        return mvc.perform(request.header("Host", "localhost").with(csrf()))
                .andReturn()
                .getResponse();
    }

    private MockHttpServletResponse sendJson(MockHttpServletRequestBuilder request, String body) throws Exception {
        return send(request.contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private static JsonNode read(MockHttpServletResponse response) throws Exception {
        String body = response.getContentAsString(StandardCharsets.UTF_8);
        assertThat(response.getStatus()).as(body).isEqualTo(200);
        return JSON.readTree(body);
    }
}
