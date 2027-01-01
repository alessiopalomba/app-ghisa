package io.github.alessiopalomba.ghisa.controller.plan;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import io.github.alessiopalomba.ghisa.controller.coach.CoachData;
import io.github.alessiopalomba.ghisa.service.coach.context.ChatContextService;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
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
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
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

    @Autowired
    private PlatformTransactionManager transactions;

    @Autowired
    private ChatContextService context;

    @Autowired
    private CoachData coach;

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
        return "{\"id\": \"" + id + "\", \"title\": \"" + title
                + "\", \"exercises\": [{\"templateId\": \"gx-barbell-squat\","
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
    void anInventedExerciseIsRefusedAndNothingIsWritten() throws Exception {
        String invented = confirm(routine(FIRST, "A").replace("gx-barbell-squat", "gx-invented"), "[1]");

        MockHttpServletResponse start = send(post("/api/plan-start"), invented);
        MockHttpServletResponse after = send(post("/api/plan-start/after/" + SECOND), invented);

        for (MockHttpServletResponse response : List.of(start, after)) {
            assertThat(response.getStatus()).isEqualTo(400);
            assertThat(response.getContentAsString()).contains("Esercizio sconosciuto");
        }
        assertThat(count("training_plan") + count("own_routine") + count("weekly_session"))
                .isZero();
    }

    @Test
    void theStarterProgrammeSavesNothingAndItsConfirmReachesTheCoach() throws Exception {
        jdbc.sql("DELETE FROM athlete_profile").update();
        jdbc.sql("DELETE FROM injury").update();
        read(
                send(
                        post("/api/injuries"),
                        "{\"bodyArea\": \"Spalla\", \"kind\": \"OTHER\", \"status\": \"ACTIVE\", \"startedOn\": \"2026-12-01\", \"muscleGroups\": []}"));

        JsonNode starter = read(send(post("/api/plan-start/starter"), "{}"));

        assertThat(starter.path("days")).hasSize(3);
        assertThat(starter.path("costUsd").asDouble()).isZero();
        assertThat(starter.path("injuries").get(0).path("bodyArea").asString()).isEqualTo("Spalla");
        assertThat(count("own_routine") + count("training_plan") + count("weekly_session"))
                .isZero();

        // As the preview turns a proposal into routines (web/src/shared/model/ownRoutine.ts).
        JsonNode first = starter.path("days").get(0).path("exercises");
        List<String> exercises = new ArrayList<>();
        for (JsonNode exercise : first) {
            List<String> sets = new ArrayList<>();
            for (JsonNode set : exercise.path("sets")) {
                sets.add("{\"type\": \"normal\", \"reps\": " + set.path("repRangeStart") + ", \"repsMax\": "
                        + set.path("repRangeEnd") + ", \"durationSeconds\": " + set.path("durationSeconds") + "}");
            }
            exercises.add("{\"templateId\": " + exercise.path("templateId") + ", \"title\": " + exercise.path("title")
                    + ", \"restSeconds\": " + exercise.path("restSeconds") + ", \"sets\": " + sets + "}");
        }
        String routine = "{\"id\": \"" + FIRST + "\", \"title\": \"Base uno\", \"exercises\": " + exercises + "}";

        read(send(post("/api/plan-start"), confirm(routine, "[1]")));

        assertThat(context.context(coach.get()))
                .contains("Base uno", first.get(0).path("title").asString());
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

    @Test
    void aConfirmWithSomethingMissingIsRefused() throws Exception {
        String ok = confirm(routine(FIRST, "A"), "[1]");
        for (String body : new String[] {
            "{}",
            "{\"routines\": []}",
            "{\"routines\": [null]}",
            "{\"routines\": [{\"title\": \"A\"}]}",
            "{\"routines\": [" + routine(FIRST, "A") + "]}",
            confirm((routine(FIRST, "A") + ",").repeat(7) + routine(SECOND, "B"), "[]"),
            ok.replace("\"18:00\"", "null"),
            ok.replace("[1]", "[8]"),
            ok.replace("[1]", "[0]"),
            ok.replace("[1]", "[null]"),
            ok.replace("[1]", "[1, null]")
        }) {
            assertThat(send(post("/api/plan-start"), body).getStatus()).as(body).isEqualTo(400);
        }
        assertThat(count("own_routine")).isZero();

        read(send(post("/api/plan-start"), ok));
        String gone = ok.replace("\"routines\"", "\"phaseId\": \"" + MORNING + "\", \"routines\"");
        assertThat(send(post("/api/plan-start"), gone).getStatus()).isEqualTo(400);
    }

    @Test
    void aMoveNeverDoublesASessionNorTouchesThePast() throws Exception {
        read(send(
                put("/api/week/schedule"),
                "{\"sessions\": [{\"id\": \"" + MORNING + "\", \"time\": \"07:00\", \"kind\": \"MORNING\"}]}"));
        LocalDate tomorrow = today.plusDays(1);
        String days = "/api/week/days/";
        String move = "/" + MORNING + "/move?zone=Europe/Rome";

        // Every day has it already.
        assertThat(send(put(days + today + move), to(tomorrow, "07:00")).getStatus())
                .isEqualTo(400);
        assertThat(send(put(days + today.minusDays(1) + move), to(today, "07:00"))
                        .getStatus())
                .isEqualTo(400);
        assertThat(send(put(days + today + move), "{\"on\": \"" + today + "\"}").getStatus())
                .isEqualTo(400);
        assertThat(send(put(days + today + move), "{\"time\": \"07:00\"}").getStatus())
                .isEqualTo(400);
        assertThat(send(put(days + today + "/" + FIRST + "/move"), to(today, "08:00"))
                        .getStatus())
                .isEqualTo(404);

        // Tomorrow's own one goes away first, then today's can take its place, and only once.
        assertThat(send(put(days + tomorrow + move), to(tomorrow.plusDays(1), "07:00"))
                        .getStatus())
                .isEqualTo(400);
        jdbc.sql(
                        "INSERT INTO session_choice (user_id, session_id, date, skipped, moved_to, moved_time)"
                                + " SELECT user_id, id, CAST(:from AS date), FALSE, CAST(:to AS date), '07:00' FROM weekly_session")
                .param("from", tomorrow.toString())
                .param("to", today.plusDays(8).toString())
                .update();
        assertThat(send(put(days + today + move), to(tomorrow, "09:00")).getStatus())
                .isEqualTo(204);
        assertThat(items(tomorrow)).hasSize(1);
        assertThat(send(put(days + today.plusDays(2) + move), to(tomorrow, "09:00"))
                        .getStatus())
                .isEqualTo(400);
    }

    @Test
    void resendingKeepsAnEditAndNewRoutinesReplaceThoseOfThePhase() throws Exception {
        String body = confirm(routine(FIRST, "A"), "[1, 3]");
        read(send(post("/api/plan-start"), body));
        jdbc.sql("UPDATE own_routine SET title = 'Mia'").update();

        read(send(post("/api/plan-start"), body));
        assertThat(jdbc.sql("SELECT title FROM own_routine").query(String.class).single())
                .isEqualTo("Mia");

        JsonNode plan = read(send(post("/api/plan-start"), confirm(routine(SECOND, "B"), "[1, 2, 4, 5]")));
        assertThat(plan.path("phases").get(0).path("routineIds"))
                .extracting(JsonNode::asString)
                .containsExactly(SECOND);
        assertThat(plan.path("daysPerWeek").asInt()).isEqualTo(4);
        assertThat(count("own_routine")).isEqualTo(2);
    }

    @Test
    void takingBackASkipKeepsTheTimeAndANewProgramCancelsTheMove() throws Exception {
        int weekday = today.getDayOfWeek().getValue();
        read(send(post("/api/plan-start?zone=Europe/Rome"), confirm(routine(FIRST, "A"), "[" + weekday + "]")));
        String id = read(mvc(get("/api/week/schedule")))
                .path("sessions")
                .get(0)
                .path("id")
                .asString();
        String day = "/api/week/days/" + today + "/" + id;
        send(put(day + "/move?zone=Europe/Rome"), to(today, "07:30"));

        send(put(day + "/skip?zone=Europe/Rome"), "{}");
        assertThat(mvc(delete(day)).getStatus()).isEqualTo(204);
        assertThat(items(today).get(0).path("session").path("time").asString()).startsWith("07:30");

        send(put(day + "/move?zone=Europe/Rome"), to(today.plusDays(1), "07:30"));
        read(send(post("/api/plan-start?zone=Europe/Rome"), confirm(routine(SECOND, "B"), "[" + weekday + "]")));
        assertThat(items(today.plusDays(1))).isEmpty();
        assertThat(items(today)).hasSize(1);
    }

    @Test
    void puttingTheChangeOffAddsAWeekOnceHoweverLateItIs() throws Exception {
        JsonNode plan = twoPhases();
        String path = "/api/plans/" + plan.path("id").asString() + "/phases/"
                + plan.path("phases").get(0).path("id").asString() + "/postpone?weeks=";
        // Two weeks of phase started 24 days ago: over since 11 days.
        jdbc.sql("UPDATE training_plan SET starts_on = starts_on - 24").update();

        read(mvc(post(path + 2)));
        JsonNode after = read(mvc(post(path + 2))).path("phases").get(0);

        assertThat(after.path("weeks").asInt()).isEqualTo(5);
        assertThat(after.path("state").asString()).isEqualTo("CURRENT");
        assertThat(after.path("daysLeft").asInt()).isEqualTo(10);

        jdbc.sql("UPDATE training_plan SET starts_on = starts_on - 100").update();
        assertThat(mvc(post(path + 5)).getStatus()).isEqualTo(400);

        // 60 weeks in the whole plan.
        jdbc.sql("UPDATE training_plan SET starts_on = CURRENT_DATE").update();
        jdbc.sql("UPDATE plan_phase SET weeks = 55 WHERE position = 1").update();
        assertThat(mvc(post(path + 5)).getStatus()).isEqualTo(400);
    }

    @Test
    void aChangeOfPhaseArchivesTheOldRoutinesOnlyWithItsConfirm() throws Exception {
        JsonNode plan = twoPhases();
        String first = plan.path("phases").get(0).path("id").asString();
        String second = plan.path("phases").get(1).path("id").asString();
        read(send(post("/api/plan-start"), confirm(routine(FIRST, "A"), "[1]")));
        String path = "/api/plan-start/after/" + first;
        String next = confirm(routine(SECOND, "B"), "[1]")
                .replace("\"routines\"", "\"phaseId\": \"" + second + "\", \"routines\"");

        // Refused (fewer days than routines, or not the phase after): nothing is closed nor archived.
        assertThat(send(post(path), next.replace("[1]", "[]").replace(second, first))
                        .getStatus())
                .isEqualTo(400);
        assertThat(send(post(path), next.replace("\"18:00\"", "null")).getStatus())
                .isEqualTo(400);
        assertThat(count("own_routine WHERE archived_at IS NOT NULL")).isZero();
        assertThat(count("plan_phase WHERE closed_on IS NOT NULL")).isZero();

        read(send(post(path), next));
        JsonNode after = read(send(post(path), next));

        assertThat(after.path("phases").get(0).path("state").asString()).isEqualTo("ENDED");
        assertThat(after.path("phases").get(1).path("routineIds"))
                .extracting(JsonNode::asString)
                .containsExactly(SECOND);
        assertThat(count("own_routine")).isEqualTo(2);
        assertThat(jdbc.sql("SELECT title FROM own_routine WHERE archived_at IS NOT NULL")
                        .query(String.class)
                        .single())
                .isEqualTo("A");
    }

    @Test
    void withTheCalendarLeftAloneTheDaysPassToTheNewRoutinesAndASecondConfirmIsRefused() throws Exception {
        JsonNode plan = twoPhases();
        String first = plan.path("phases").get(0).path("id").asString();
        String second = plan.path("phases").get(1).path("id").asString();
        read(send(post("/api/plan-start"), confirm(routine(FIRST, "A"), "[1, 4]")));
        String into = "\"phaseId\": \"" + second + "\", \"routines\"";
        String next = confirm(routine(SECOND, "B"), "[]").replace("\"routines\"", into);

        read(send(post("/api/plan-start/after/" + first), next));

        assertThat(read(mvc(get("/api/week/schedule"))).path("sessions"))
                .extracting(s -> s.path("routineId").asString())
                .containsExactly(SECOND, SECOND);
        String other = confirm(routine(MORNING, "C"), "[]").replace("\"routines\"", into);
        assertThat(send(post("/api/plan-start/after/" + first), other).getStatus())
                .isEqualTo(400);
        assertThat(count("own_routine")).isEqualTo(2);
    }

    /** A routine linked while the confirm waits for the phase is not written over with what was there before. */
    @Test
    void aChangeMadeWhileTheConfirmWaitsIsKept() throws Exception {
        JsonNode plan = twoPhases();
        String first = plan.path("phases").get(0).path("id").asString();
        String second = plan.path("phases").get(1).path("id").asString();
        read(send(post("/api/plan-start"), confirm(routine(FIRST, "A"), "[]")));
        String next = confirm(routine(SECOND, "B"), "[]")
                .replace("\"routines\"", "\"phaseId\": \"" + second + "\", \"routines\"");

        var confirmed = new TransactionTemplate(transactions).execute(status -> {
            jdbc.sql("UPDATE plan_phase SET routine_ids = routine_ids || ',extra' WHERE position = 0")
                    .update();
            var sending = CompletableFuture.supplyAsync(() -> {
                try {
                    return send(post("/api/plan-start/after/" + first), next).getStatus();
                } catch (Exception e) {
                    throw new IllegalStateException(e);
                }
            });
            while (jdbc.sql("SELECT count(*) FROM pg_locks WHERE NOT granted")
                            .query(Long.class)
                            .single()
                    == 0) {
                assertThat(sending).isNotDone();
                Thread.onSpinWait();
            }
            return sending;
        });

        assertThat(confirmed.get(30, TimeUnit.SECONDS)).isEqualTo(200);
        assertThat(jdbc.sql("SELECT routine_ids FROM plan_phase WHERE position = 0")
                        .query(String.class)
                        .single())
                .endsWith(",extra");
    }

    private JsonNode twoPhases() throws Exception {
        return read(send(
                post("/api/plans"),
                "{\"name\": \"Anno\", \"daysPerWeek\": 3, \"phases\": ["
                        + "{\"kind\": \"ACCUMULATION\", \"name\": \"Volume\", \"weeks\": 2},"
                        + "{\"kind\": \"DELOAD\", \"name\": \"Scarico\", \"weeks\": 1}]}"));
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
