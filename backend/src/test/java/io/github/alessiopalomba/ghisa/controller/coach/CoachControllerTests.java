package io.github.alessiopalomba.ghisa.controller.coach;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import io.github.alessiopalomba.ghisa.controller.HevyRows;
import io.github.alessiopalomba.ghisa.controller.RoutineTestData;
import io.github.alessiopalomba.ghisa.model.dto.hevy.HevyResourceDto;
import io.github.alessiopalomba.ghisa.model.hevy.HevyResourceKind;
import io.github.alessiopalomba.ghisa.service.coach.CommandRunner;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Path;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.simple.JdbcClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Chat and injury advice end to end: real HTTP and Postgres, but a fake Claude Code process (invented answers). */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({HevyRows.class, TestcontainersConfiguration.class, CoachControllerTests.FakeClaude.class})
class CoachControllerTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final LocalDate TODAY = LocalDate.now(ZoneId.of("Europe/Rome"));

    /** What the fake process was given, and what it answers next. */
    static final class FakeRunner extends CommandRunner {
        final List<String> stdins = new CopyOnWriteArrayList<>();
        volatile String answer = "{\"result\": \"Riposa e ricomincia piano.\", \"total_cost_usd\": 0.05}";
        volatile int exitCode = 0;

        @Override
        public Result run(List<String> command, String stdin, Path workDir, Duration timeout, Set<String> removedEnv) {
            stdins.add(stdin);
            return new Result(exitCode, answer);
        }
    }

    @TestConfiguration
    static class FakeClaude {
        @Bean
        @Primary
        FakeRunner fakeRunner() {
            return new FakeRunner();
        }
    }

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private FakeRunner runner;

    @Autowired
    private HevyRows resources;

    @BeforeEach
    void reset() {
        jdbc.sql("DELETE FROM plan_phase").update();
        jdbc.sql("DELETE FROM training_plan").update();
        jdbc.sql("DELETE FROM injury").update();
        jdbc.sql("DELETE FROM conversation").update();
        jdbc.sql("DELETE FROM workout").update();
        jdbc.sql("DELETE FROM hevy_workout_raw").update();
        jdbc.sql("DELETE FROM hevy_resource_raw").update();
        for (String template : RoutineTestData.TEMPLATES) {
            resources.storeOne(
                    HevyResourceKind.EXERCISE_TEMPLATE,
                    new HevyResourceDto(JSON.readTree(template).path("id").asString(), null, template));
        }
        runner.stdins.clear();
        runner.exitCode = 0;
        runner.answer = "{\"result\": \"Riposa e ricomincia piano.\", \"total_cost_usd\": 0.05}";
    }

    private static final String ADVICE_TEXT =
            "{\"estimatedDays\": 12, \"rationale\": \"Stima generale.\", \"canResume\": \"CAREFULLY\", "
                    + "\"returnPlan\": [\"Cammina\", \"Leg curl leggero\"], \"avoid\": [\"Stacco rumeno\"], \"warnings\": [\"Dolore forte\"]}";

    private String createInjury() throws Exception {
        String body =
                "{\"bodyArea\": \"gamba destra\", \"kind\": \"MUSCLE\", \"status\": \"ACTIVE\", \"muscleGroups\": [\"hamstrings\"],"
                        + " \"currentCondition\": \"cammino bene\", \"startedOn\": \"" + TODAY + "\"}";
        return JSON.readTree(
                        send("POST", "/api/injuries", body, "application/json").body())
                .path("id")
                .asString();
    }

    @Test
    void chatSendsTheContextAndTheConversationToClaudeAndReturnsItsReply() throws Exception {
        createInjury();

        HttpResponse<String> response = send(
                "POST",
                "/api/chat",
                "{\"messages\": [{\"role\": \"user\", \"content\": \"Posso fare squat?\"}]}",
                "application/json");

        assertThat(response.statusCode()).isEqualTo(200);
        JsonNode reply = JSON.readTree(response.body());
        assertThat(reply.path("reply").asString()).isEqualTo("Riposa e ricomincia piano.");
        assertThat(reply.path("costUsd").asDouble()).isEqualTo(0.05);
        assertThat(runner.stdins)
                .singleElement()
                .satisfies(stdin -> assertThat(stdin)
                        .contains(
                                "DATA DI OGGI: " + TODAY,
                                "- gamba destra (MUSCLE, ACTIVE)",
                                "Come sta ora: cammino bene",
                                "Utente: Posso fare squat?"));
    }

    @Test
    void theContextIncludesTheWorkoutsRecordedInGhisa() throws Exception {
        jdbc.sql("DELETE FROM workout").update();
        jdbc.sql("""
                INSERT INTO workout (user_id, id, title, start_time, end_time)
                VALUES (?, gen_random_uuid(), 'Nata in Ghisa', now() - interval '1 hour', now())
                """)
                .param(java.util.UUID.fromString("00000000-0000-0000-0000-000000000001"))
                .update();
        try {
            send(
                    "POST",
                    "/api/chat",
                    "{\"messages\": [{\"role\": \"user\", \"content\": \"ciao\"}]}",
                    "application/json");

            assertThat(runner.stdins.getLast()).contains("Nata in Ghisa");
        } finally {
            jdbc.sql("DELETE FROM workout").update();
        }
    }

    @Test
    void theContextHasTheOwnRoutinesInUseAndNoHevyOne() throws Exception {
        jdbc.sql("DELETE FROM own_routine").update();
        resources.storeOne(
                HevyResourceKind.ROUTINE,
                new HevyResourceDto(
                        "copied", null, RoutineTestData.routine("copied", "Vecchia di Hevy", RoutineTestData.READ_AT)));
        resources.storeOne(
                HevyResourceKind.ROUTINE,
                new HevyResourceDto(
                        "other", null, RoutineTestData.routine("other", "Solo su Hevy", RoutineTestData.READ_AT)));
        java.util.UUID user = java.util.UUID.fromString("00000000-0000-0000-0000-000000000001");
        jdbc.sql("""
                INSERT INTO own_routine (user_id, id, title, source_hevy_id, updated_at)
                VALUES (?, '44444444-4444-4444-4444-444444444444', 'Copia di Ghisa', 'copied', now())
                """).param(user).update();
        jdbc.sql("""
                INSERT INTO own_routine_exercise (user_id, routine_id, exercise_index, template_id, title, rest_seconds)
                VALUES (?, '44444444-4444-4444-4444-444444444444', 0, 'tmpl-bench', 'Panca mia', 75)
                """).param(user).update();
        jdbc.sql("""
                INSERT INTO own_routine_set (user_id, routine_id, exercise_index, set_index, type, weight_kg, reps)
                VALUES (?, '44444444-4444-4444-4444-444444444444', 0, 0, 'normal', 62.5, 9)
                """).param(user).update();
        try {
            send(
                    "POST",
                    "/api/chat",
                    "{\"messages\": [{\"role\": \"user\", \"content\": \"ciao\"}]}",
                    "application/json");

            assertThat(runner.stdins.getLast())
                    .contains("Copia di Ghisa: Panca mia 1 serie [9 @ 62.5 kg], recupero pianificato 75 s")
                    .doesNotContain("Vecchia di Hevy", "Solo su Hevy");

            jdbc.sql("UPDATE own_routine SET archived_at = now()").update();
            send(
                    "POST",
                    "/api/chat",
                    "{\"messages\": [{\"role\": \"user\", \"content\": \"ciao\"}]}",
                    "application/json");
            assertThat(runner.stdins.getLast()).doesNotContain("Copia di Ghisa");
        } finally {
            jdbc.sql("DELETE FROM own_routine").update();
        }
    }

    @Test
    void asksAboutOneInterviewScreenWithoutSavingAnything() throws Exception {
        runner.answer = JSON.writeValueAsString(Map.of(
                "result",
                "{\"answer\": \"Tre giorni vanno bene.\", \"suggestion\": {\"weekdays\": [5, 1, 3, 9], \"minutes\": 45}}",
                "total_cost_usd",
                0.01));

        HttpResponse<String> response = send(
                "POST",
                "/api/interview/advice",
                "{\"step\": \"DAYS\", \"answers\": \"Giorni: Lun, Mar\"}",
                "application/json");

        assertThat(response.statusCode()).isEqualTo(200);
        JsonNode body = JSON.readTree(response.body());
        assertThat(body.path("answer").asString()).isEqualTo("Tre giorni vanno bene.");
        assertThat(body.path("suggestion").path("weekdays").toString()).isEqualTo("[1,3,5]");
        assertThat(body.path("suggestion").path("minutes").isNull()).isTrue();
        assertThat(runner.stdins.getLast())
                .contains("Giorni: Lun, Mar", "PRINCIPI VERIFICATI", "almeno 2 giorni a settimana")
                .doesNotContain("ULTIMI ALLENAMENTI", "SCHEDE (", "dolore a un’articolazione");
        for (String table : new String[] {"conversation", "athlete_profile", "injury"}) {
            assertThat(jdbc.sql("SELECT count(*) FROM " + table)
                            .query(Long.class)
                            .single())
                    .isZero();
        }
    }

    @Test
    void refusesABadInterviewQuestionWithoutCallingClaude() throws Exception {
        int before = runner.stdins.size();
        for (String body : new String[] {
            "{}",
            "{\"step\": \"NOPE\", \"answers\": \"x\"}",
            "{\"step\": \"GOAL\"}",
            "{\"step\": \"GOAL\", \"answers\": \"" + "x".repeat(4001) + "\"}"
        }) {
            assertThat(send("POST", "/api/interview/advice", body, "application/json")
                            .statusCode())
                    .isEqualTo(400);
        }
        assertThat(runner.stdins).hasSize(before);
    }

    @Test
    void draftsTheMorningRoutineAndARunWithoutSavingThem() throws Exception {
        createInjury();
        runner.answer = JSON.writeValueAsString(Map.of(
                "result",
                "{\"answer\": \"Piano.\", \"exercises\": [{\"name\": \"Gatto\", \"sets\": 1, \"reps\": 10}],"
                        + " \"rest\": false, \"kind\": \"INTERVALS\", \"durationSeconds\": 7200}",
                "total_cost_usd",
                0.01));

        JsonNode morning = JSON.readTree(
                send("POST", "/api/coach/morning", "{}", "application/json").body());
        assertThat(morning.path("exercises").get(0).path("name").asString()).isEqualTo("Gatto");
        assertThat(runner.stdins.getLast()).contains("routine del mattino", "gamba destra");

        JsonNode run = JSON.readTree(
                send("POST", "/api/coach/run?zone=Europe/Rome", "{\"request\": \"ho 40 minuti\"}", "application/json")
                        .body());
        assertThat(run.path("rest").asBoolean()).isFalse();
        assertThat(run.path("kind").asString()).isEqualTo("EASY");
        assertThat(run.path("durationSeconds").asInt()).isEqualTo(1800);
        assertThat(run.path("distanceMeters").isNull()).isTrue();
        assertThat(runner.stdins.getLast()).contains("«ho 40 minuti»", "prossima corsa");
        for (String table : new String[] {"conversation", "run", "morning_exercise"}) {
            assertThat(jdbc.sql("SELECT count(*) FROM " + table)
                            .query(Long.class)
                            .single())
                    .isZero();
        }
    }

    @Test
    void looksAtTodayAndDropsChangesToWhatIsNotPlanned() throws Exception {
        runner.answer = JSON.writeValueAsString(Map.of(
                "result",
                "{\"answer\": \"Piano.\", \"verdict\": \"LIGHT\", \"actions\": [{\"sessionId\": \"x\", \"action\": \"SKIP\"}]}",
                "total_cost_usd",
                0.01));

        JsonNode advice = JSON.readTree(
                send("POST", "/api/coach/today?zone=Europe/Rome", "{\"request\": \"sono stanco\"}", "application/json")
                        .body());

        assertThat(advice.path("verdict").asString()).isEqualTo("LIGHT");
        assertThat(advice.path("actions")).isEmpty();
        assertThat(runner.stdins.getLast()).contains("DA FARE OGGI", "«sono stanco»");
    }

    @Test
    void reviewsTheWeekAndAppliesBothChangesOrNeither() throws Exception {
        jdbc.sql("DELETE FROM weekly_session").update();
        jdbc.sql("DELETE FROM morning_exercise").update();
        String id = UUID.randomUUID().toString();
        String session = "{\"id\": \"" + id + "\", \"weekday\": 1, \"time\": \"18:00:00\", "
                + "\"kind\": \"ROUTINE\", \"routineId\": \"gambe\"}";
        assertThat(send("PUT", "/api/week/schedule", "{\"sessions\": [" + session + "]}", "application/json")
                        .statusCode())
                .isEqualTo(200);
        runner.answer = JSON.writeValueAsString(Map.of(
                "result",
                "{\"answer\": \"Piano.\", \"schedule\": [" + session.replace("1,", "2,")
                        + "], \"morning\": [{\"name\": \"Plank\", \"sets\": 2, \"seconds\": 30}]}",
                "total_cost_usd",
                0.01));

        JsonNode review = JSON.readTree(
                send("POST", "/api/coach/review", "{}", "application/json").body());

        assertThat(review.path("schedule").get(0).path("id").asString()).isEqualTo(id);
        assertThat(review.path("schedule").get(0).path("weekday").asInt()).isEqualTo(2);
        assertThat(runner.stdins.getLast()).contains("ULTIMI 7 GIORNI", "PROGRAMMA DI ORA", id);

        String proposal = "\"schedule\": " + review.path("schedule") + ", \"morning\": " + review.path("morning");
        String stale = "{\"before\": {\"schedule\": [], \"morning\": []}, " + proposal + "}";
        HttpResponse<String> refused = send("POST", "/api/coach/review/apply", stale, "application/json");
        assertThat(refused.statusCode()).isEqualTo(409);
        assertThat(refused.body()).contains("I dati sono cambiati");

        // A routine that was never planned: the morning routine is not written either.
        String before = "{\"before\": {\"schedule\": [" + session + "], \"morning\": []}, ";
        String foreign = before + proposal.replace("gambe", "altra") + "}";
        assertThat(send("POST", "/api/coach/review/apply", foreign, "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(JSON.readTree(get("/api/week/morning").body()).path("exercises"))
                .isEmpty();

        assertThat(send("POST", "/api/coach/review/apply", before + proposal + "}", "application/json")
                        .statusCode())
                .isEqualTo(200);
        assertThat(JSON.readTree(get("/api/week/schedule").body())
                        .path("sessions")
                        .get(0)
                        .path("weekday")
                        .asInt())
                .isEqualTo(2);
        assertThat(JSON.readTree(get("/api/week/morning").body()).path("exercises"))
                .hasSize(1);
        jdbc.sql("DELETE FROM weekly_session").update();
        jdbc.sql("DELETE FROM morning_exercise").update();
    }

    @Test
    void looksBackAtAWorkout() throws Exception {
        String id = UUID.randomUUID().toString();
        String workout = "{\"title\": \"Gambe\", \"startTime\": \"2026-11-09T10:00:00Z\", "
                + "\"endTime\": \"2026-11-09T11:00:00Z\", \"sets\": [{\"exerciseIndex\": 0, "
                + "\"templateId\": \"tmpl-squat\", \"exerciseTitle\": \"Squat\", \"setIndex\": 0, "
                + "\"type\": \"normal\", \"weightKg\": 80, \"reps\": 5}]}";
        assertThat(send("PUT", "/api/workouts/" + id, workout, "application/json")
                        .statusCode())
                .isEqualTo(200);
        runner.answer = JSON.writeValueAsString(Map.of(
                "result",
                "{\"answer\": \"Piano.\", \"food\": \"Riso.\", \"supplements\": [{\"name\": \"Mai\", \"advice\": \"x\"}]}",
                "total_cost_usd",
                0.01));

        JsonNode debrief = JSON.readTree(send("POST", "/api/coach/debrief/" + id, "{}", "application/json")
                .body());

        assertThat(debrief.path("food").asString()).isEqualTo("Riso.");
        assertThat(debrief.path("supplements")).isEmpty();
        assertThat(runner.stdins.getLast()).contains("QUESTO ALLENAMENTO", "volume 400 kg", "INTEGRATORI REGISTRATI");
        int calls = runner.stdins.size();
        assertThat(send("POST", "/api/coach/debrief/" + UUID.randomUUID(), "{}", "application/json")
                        .statusCode())
                .isEqualTo(404);
        assertThat(runner.stdins).hasSize(calls);
    }

    @Test
    void refusesABadDraftRequestWithoutCallingClaude() throws Exception {
        int before = runner.stdins.size();
        String tooLong = "{\"request\": \"" + "x".repeat(501) + "\"}";

        for (String path :
                new String[] {"/api/coach/morning", "/api/coach/run", "/api/coach/today", "/api/coach/review"}) {
            assertThat(send("POST", path, tooLong, "application/json").statusCode())
                    .isEqualTo(400);
        }
        assertThat(send("POST", "/api/coach/run?zone=Nope/Nowhere", "{}", "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(runner.stdins).hasSize(before);
    }

    @Test
    void theFixedAdviceAlwaysCarriesItsSource() throws Exception {
        JsonNode principles = JSON.readTree(
                send("GET", "/api/coach/knowledge", "", "application/json").body());

        assertThat(principles.size()).isPositive();
        for (JsonNode principle : principles) {
            assertThat(principle.path("source").asString()).isNotBlank();
            assertThat(principle.path("url").asString()).startsWith("https://");
        }
    }

    @Test
    void chatRefusesABadConversationWithoutCallingClaude() throws Exception {
        assertThat(send("POST", "/api/chat", "{\"messages\": []}", "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send(
                                "POST",
                                "/api/chat",
                                "{\"messages\": [{\"role\": \"system\", \"content\": \"x\"}]}",
                                "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send("POST", "/api/chat", "{}", "application/json").statusCode())
                .isEqualTo(400);
        assertThat(send("POST", "/api/chat", "{\"messages\": [{\"role\": \"user\", \"content\": \"x\"}]}", "text/plain")
                        .statusCode())
                .as("not JSON")
                .isEqualTo(415);
        assertThat(runner.stdins).isEmpty();
    }

    @Test
    void adviceReturnsTheCheckedAnswerWithOurDisclaimer() throws Exception {
        String id = createInjury();
        runner.answer = JSON.writeValueAsString(java.util.Map.of("result", ADVICE_TEXT, "total_cost_usd", 0.1));

        HttpResponse<String> response = send("POST", "/api/injuries/" + id + "/advice", "{}", "application/json");

        assertThat(response.statusCode()).isEqualTo(200);
        JsonNode advice = JSON.readTree(response.body());
        assertThat(advice.path("estimatedDays").asInt()).isEqualTo(12);
        assertThat(advice.path("canResume").asString()).isEqualTo("CAREFULLY");
        assertThat(advice.path("returnPlan")).hasSize(2);
        assertThat(advice.path("avoid").get(0).asString()).isEqualTo("Stacco rumeno");
        assertThat(advice.path("disclaimer").asString()).contains("Non è una valutazione medica");
        assertThat(runner.stdins.getFirst()).contains("«gamba destra»", "SOLO con un oggetto JSON");
    }

    @Test
    void theSameAdviceIsNotAskedTwiceUntilSomethingChanges() throws Exception {
        String id = createInjury();
        runner.answer = JSON.writeValueAsString(java.util.Map.of("result", ADVICE_TEXT, "total_cost_usd", 0.1));
        String path = "/api/injuries/" + id + "/advice";

        HttpResponse<String> first = send("POST", path, "{}", "application/json");
        HttpResponse<String> again = send("POST", path, "{}", "application/json");

        assertThat(again.body()).isEqualTo(first.body());
        assertThat(runner.stdins).hasSize(1);
        jdbc.sql("UPDATE injury SET current_condition = 'meglio'").update();
        assertThat(send("POST", path, "{}", "application/json").statusCode()).isEqualTo(200);
        assertThat(runner.stdins).hasSize(2);
    }

    @Test
    void anAnsweredChatIsSavedContinuedReopenedAndDeleted() throws Exception {
        runner.answer = "{\"result\": \"prima risposta\\nNOTA: spalla delicata\"}";
        String question = "domanda   " + "lunga ".repeat(30);
        JsonNode first = JSON.readTree(send(
                        "POST",
                        "/api/chat",
                        "{\"messages\": [{\"role\": \"user\", \"content\": \"" + question + "\"}]}",
                        "application/json")
                .body());
        String id = first.path("conversationId").asString();
        assertThat(first.path("proposedNote").asString()).isEqualTo("spalla delicata");

        runner.answer = "{\"result\": \"seconda risposta\"}";
        JsonNode second = JSON.readTree(send(
                        "POST",
                        "/api/chat",
                        "{\"conversationId\": \"" + id
                                + "\", \"messages\": [{\"role\": \"user\", \"content\": \"ancora\"}]}",
                        "application/json")
                .body());
        assertThat(second.path("conversationId").asString()).isEqualTo(id);

        JsonNode list = JSON.readTree(get("/api/conversations").body());
        assertThat(list).hasSize(1);
        assertThat(list.get(0).path("title").asString())
                .hasSize(80)
                .startsWith("domanda lunga")
                .endsWith("…");
        JsonNode messages = JSON.readTree(get("/api/conversations/" + id).body());
        assertThat(messages)
                .extracting(
                        m -> m.path("role").asString() + ":" + m.path("content").asString())
                .containsExactly(
                        "user:" + question.strip(),
                        "assistant:prima risposta",
                        "user:ancora",
                        "assistant:seconda risposta");

        assertThat(send("DELETE", "/api/conversations/" + id, "", "application/json")
                        .statusCode())
                .isEqualTo(204);
        assertThat(get("/api/conversations/" + id).statusCode()).isEqualTo(404);
        assertThat(jdbc.sql("SELECT count(*) FROM chat_message")
                        .query(Integer.class)
                        .single())
                .isZero();
    }

    @Test
    void aChatDeletedMeanwhileStartsANewOneAndAllCanBeDeleted() throws Exception {
        runner.answer = "{\"result\": \"ok\"}";
        String body = "{\"conversationId\": \"00000000-0000-0000-0000-000000000009\","
                + " \"messages\": [{\"role\": \"user\", \"content\": \"ciao\"}]}";
        JsonNode reply = JSON.readTree(
                send("POST", "/api/chat", body, "application/json").body());

        assertThat(reply.path("conversationId").asString()).isNotEqualTo("00000000-0000-0000-0000-000000000009");
        assertThat(JSON.readTree(get("/api/conversations").body())
                        .get(0)
                        .path("title")
                        .asString())
                .isEqualTo("ciao");
        assertThat(send("DELETE", "/api/conversations", "", "application/json").statusCode())
                .isEqualTo(204);
        assertThat(JSON.readTree(get("/api/conversations").body())).isEmpty();
    }

    private HttpResponse<String> get(String path) throws Exception {
        try (java.net.http.HttpClient client = java.net.http.HttpClient.newHttpClient()) {
            return client.send(
                    HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                            .build(),
                    HttpResponse.BodyHandlers.ofString());
        }
    }

    private static final String PROPOSAL =
            "{\"title\": \"Rientro\", \"rationale\": \"Senza stacchi.\", \"exercises\": ["
                    + "{\"name\": \"squat (barbell)\", \"restSeconds\": 150, \"notes\": [\"Carico ridotto\"], \"sets\": ["
                    + "{\"type\": \"warmup\", \"weightKg\": 40, \"reps\": 8}, {\"weightKg\": 75, \"repRangeStart\": 6, \"repRangeEnd\": 8}]},"
                    + "{\"name\": \"Bench Press (Barbell)\", \"sets\": []}, {\"name\": \"Trampoline Press\"}]}";

    @Test
    void aProposalIsADraftWithKnownExercisesAndTheNamesThatDidNotMatch() throws Exception {
        runner.answer = JSON.writeValueAsString(java.util.Map.of("result", PROPOSAL, "total_cost_usd", 0.08));

        HttpResponse<String> response =
                send("POST", "/api/routine-proposals", "{\"request\": \"scheda di rientro\"}", "application/json");

        assertThat(response.statusCode()).isEqualTo(200);
        JsonNode proposal = JSON.readTree(response.body());
        assertThat(proposal.path("title").asString()).isEqualTo("Rientro");
        assertThat(proposal.path("rationale").asString()).isEqualTo("Senza stacchi.");
        assertThat(proposal.path("costUsd").asDouble()).isEqualTo(0.08);
        assertThat(proposal.path("exercises")).hasSize(2);
        // Hevy's own exercises are not selectable: its names lead to Ghisa's.
        JsonNode squat = proposal.path("exercises").get(0);
        assertThat(squat.path("templateId").asString()).isEqualTo("gx-barbell-squat");
        assertThat(squat.path("title").asString()).isEqualTo("Squat con bilanciere");
        assertThat(squat.path("restSeconds").asInt()).isEqualTo(150);
        assertThat(squat.path("sets")).hasSize(2);
        assertThat(squat.path("sets").get(1).path("repRangeEnd").asInt()).isEqualTo(8);
        assertThat(proposal.path("exercises").get(1).path("sets"))
                .as("default sets")
                .hasSize(3);
        assertThat(proposal.path("unmatched").get(0).asString()).isEqualTo("Trampoline Press");
        assertThat(runner.stdins)
                .singleElement()
                .satisfies(stdin -> assertThat(stdin)
                        .contains(
                                "DATA DI OGGI: " + TODAY,
                                "L'utente chiede: «scheda di rientro»",
                                "SOLO con un oggetto JSON"));
        assertThat(jdbc.sql("SELECT count(*) FROM hevy_resource_raw WHERE kind = 'ROUTINE'")
                        .query(Long.class)
                        .single())
                .as("a proposal saves nothing")
                .isZero();
    }

    @Test
    void aBadProposalRequestIsRefusedWithoutCallingClaude() throws Exception {
        assertThat(send("POST", "/api/routine-proposals", "{}", "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send("POST", "/api/routine-proposals", "{\"request\": \"  \"}", "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send(
                                "POST",
                                "/api/routine-proposals",
                                "{\"request\": \"" + "x".repeat(1001) + "\"}",
                                "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send("POST", "/api/routine-proposals", "{\"request\": \"x\"}", "text/plain")
                        .statusCode())
                .isEqualTo(415);
        assertThat(runner.stdins).isEmpty();
        assertThat(send(
                                "POST",
                                "/api/routine-proposals",
                                "{\"request\": \"" + "x".repeat(1000) + "\"}",
                                "application/json")
                        .statusCode())
                .as("exactly the limit reaches Claude, whose default fake answer is not a proposal")
                .isEqualTo(503);
        assertThat(runner.stdins).hasSize(1);
    }

    @Test
    void aProposalClaudeCannotMakeIs503() throws Exception {
        runner.answer = JSON.writeValueAsString(
                java.util.Map.of("result", "{\"title\": \"A\", \"exercises\": [{\"name\": \"Trampoline Press\"}]}"));

        HttpResponse<String> response =
                send("POST", "/api/routine-proposals", "{\"request\": \"x\"}", "application/json");

        assertThat(response.statusCode()).isEqualTo(503);
        assertThat(JSON.readTree(response.body()).path("message").asString()).contains("esercizi che conosco");
    }

    @Test
    void aProgramIsADraftWithOneRoutinePerDayAndAsksForExactlyThatManyDays() throws Exception {
        runner.answer = JSON.writeValueAsString(java.util.Map.of(
                "result",
                "{\"title\": \"Tre giorni\", \"rationale\": \"Divisi.\", \"days\": ["
                        + "{\"name\": \"Gambe\", \"exercises\": [{\"name\": \"Squat (Barbell)\"}, {\"name\": \"Trampoline Press\"}]},"
                        + "{\"name\": \"Petto\", \"exercises\": [{\"name\": \"Bench Press (Barbell)\"}]}]}",
                "total_cost_usd",
                0.11));

        HttpResponse<String> response = send(
                "POST",
                "/api/program-proposals",
                "{\"daysPerWeek\": 3, \"goal\": \"massa\", \"request\": \"senza stacchi\"}",
                "application/json");

        assertThat(response.statusCode()).isEqualTo(200);
        JsonNode program = JSON.readTree(response.body());
        assertThat(program.path("title").asString()).isEqualTo("Tre giorni");
        assertThat(program.path("costUsd").asDouble()).isEqualTo(0.11);
        assertThat(program.path("days")).hasSize(2);
        assertThat(program.path("days").get(0).path("name").asString()).isEqualTo("Gambe");
        assertThat(program.path("days")
                        .get(0)
                        .path("exercises")
                        .get(0)
                        .path("templateId")
                        .asString())
                .isEqualTo("gx-barbell-squat");
        assertThat(program.path("days").get(0).path("unmatched").get(0).asString())
                .isEqualTo("Trampoline Press");
        assertThat(runner.stdins)
                .singleElement()
                .satisfies(stdin -> assertThat(stdin)
                        .contains(
                                "si allena 3 giorni a settimana",
                                "obiettivo: «massa»",
                                "«senza stacchi»",
                                "esattamente 3 allenamenti",
                                "SOLO con un oggetto JSON"));
        assertThat(jdbc.sql("SELECT count(*) FROM hevy_resource_raw WHERE kind = 'ROUTINE'")
                        .query(Long.class)
                        .single())
                .as("a program proposal saves nothing")
                .isZero();
    }

    @Test
    void aBadProgramRequestIsRefusedWithoutCallingClaude() throws Exception {
        assertThat(send("POST", "/api/program-proposals", "{}", "application/json")
                        .statusCode())
                .as("no days")
                .isEqualTo(400);
        assertThat(send("POST", "/api/program-proposals", "{\"daysPerWeek\": 0}", "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send("POST", "/api/program-proposals", "{\"daysPerWeek\": 7}", "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send(
                                "POST",
                                "/api/program-proposals",
                                "{\"daysPerWeek\": 3, \"goal\": \"" + "g".repeat(201) + "\"}",
                                "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send(
                                "POST",
                                "/api/program-proposals",
                                "{\"daysPerWeek\": 3, \"request\": \"" + "x".repeat(1001) + "\"}",
                                "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send("POST", "/api/program-proposals", "{\"daysPerWeek\": 3}", "text/plain")
                        .statusCode())
                .isEqualTo(415);
        assertThat(runner.stdins).isEmpty();
        assertThat(send(
                                "POST",
                                "/api/program-proposals",
                                "{\"daysPerWeek\": 6, \"goal\": \"" + "g".repeat(200) + "\", \"request\": \""
                                        + "x".repeat(1000) + "\"}",
                                "application/json")
                        .statusCode())
                .as("exactly the limits reach Claude, whose default fake answer is not a program")
                .isEqualTo(503);
        assertThat(runner.stdins).hasSize(1);
    }

    @Test
    void aProgramClaudeCannotMakeIs503() throws Exception {
        runner.answer = JSON.writeValueAsString(java.util.Map.of("result", "{\"title\": \"A\", \"days\": []}"));

        HttpResponse<String> response =
                send("POST", "/api/program-proposals", "{\"daysPerWeek\": 3}", "application/json");

        assertThat(response.statusCode()).isEqualTo(503);
        assertThat(JSON.readTree(response.body()).path("message").asString()).contains("esercizi che conosco");
    }

    @Test
    void aPlanProposalIsADraftOfPhasesAndAsksForTheMonths() throws Exception {
        runner.answer = JSON.writeValueAsString(java.util.Map.of(
                "result",
                "{\"title\": \"Anno\", \"rationale\": \"Blocchi.\", \"phases\": ["
                        + "{\"kind\": \"RETURN\", \"name\": \"Rientro\", \"weeks\": 3}, {\"kind\": \"ACCUMULATION\", \"name\": \"Volume\", \"weeks\": 6}]}",
                "total_cost_usd",
                0.13));

        HttpResponse<String> response = send(
                "POST",
                "/api/plan-proposals",
                "{\"daysPerWeek\": 4, \"months\": 6, \"goal\": \"massa\"}",
                "application/json");

        assertThat(response.statusCode()).isEqualTo(200);
        JsonNode plan = JSON.readTree(response.body());
        assertThat(plan.path("title").asString()).isEqualTo("Anno");
        assertThat(plan.path("costUsd").asDouble()).isEqualTo(0.13);
        assertThat(plan.path("phases")).hasSize(2);
        assertThat(plan.path("phases").get(0).path("kind").asString()).isEqualTo("RETURN");
        assertThat(runner.stdins)
                .singleElement()
                .satisfies(stdin -> assertThat(stdin)
                        .contains(
                                "si allena 4 giorni a settimana",
                                "prossimi 6 mesi",
                                "obiettivo: «massa»",
                                "ACCUMULATION, INTENSIFICATION, DELOAD, RETURN, OTHER"));
        assertThat(jdbc.sql("SELECT count(*) FROM training_plan")
                        .query(Long.class)
                        .single())
                .as("a proposal saves nothing")
                .isZero();
    }

    @Test
    void aPlanProposalWithoutMonthsCoversAYearAndBadRequestsNeverReachClaude() throws Exception {
        runner.answer = JSON.writeValueAsString(
                java.util.Map.of("result", "{\"title\": \"A\", \"phases\": [{\"name\": \"F\", \"weeks\": 4}]}"));

        assertThat(send("POST", "/api/plan-proposals", "{\"daysPerWeek\": 3}", "application/json")
                        .statusCode())
                .isEqualTo(200);
        assertThat(runner.stdins)
                .singleElement()
                .satisfies(stdin -> assertThat(stdin).contains("prossimi 12 mesi"));
        runner.stdins.clear();

        assertThat(send("POST", "/api/plan-proposals", "{}", "application/json").statusCode())
                .as("no days")
                .isEqualTo(400);
        assertThat(send("POST", "/api/plan-proposals", "{\"daysPerWeek\": 7}", "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send("POST", "/api/plan-proposals", "{\"daysPerWeek\": 3, \"months\": 0}", "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send("POST", "/api/plan-proposals", "{\"daysPerWeek\": 3, \"months\": 13}", "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send(
                                "POST",
                                "/api/plan-proposals",
                                "{\"daysPerWeek\": 3, \"goal\": \"" + "g".repeat(201) + "\"}",
                                "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send(
                                "POST",
                                "/api/plan-proposals",
                                "{\"daysPerWeek\": 3, \"request\": \"" + "x".repeat(1001) + "\"}",
                                "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(runner.stdins).isEmpty();
        assertThat(send(
                                "POST",
                                "/api/plan-proposals",
                                "{\"daysPerWeek\": 1, \"months\": 12, \"goal\": \"" + "g".repeat(200)
                                        + "\", \"request\": \"" + "x".repeat(1000) + "\"}",
                                "application/json")
                        .statusCode())
                .as("exactly the limits reach Claude")
                .isEqualTo(200);
    }

    @Test
    void aPlanClaudeCannotMakeIs503() throws Exception {
        runner.answer = JSON.writeValueAsString(java.util.Map.of("result", "{\"title\": \"A\", \"phases\": []}"));

        HttpResponse<String> response = send("POST", "/api/plan-proposals", "{\"daysPerWeek\": 3}", "application/json");

        assertThat(response.statusCode()).isEqualTo(503);
        assertThat(JSON.readTree(response.body()).path("message").asString()).contains("fasi utilizzabili");
    }

    @Test
    void adviceForAnUnknownInjuryIs404AndNothingIsAsked() throws Exception {
        assertThat(send("POST", "/api/injuries/00000000-0000-0000-0000-000000000009/advice", "{}", "application/json")
                        .statusCode())
                .isEqualTo(404);
        assertThat(runner.stdins).isEmpty();
    }

    @Test
    void whenClaudeFailsOrAnswersBadlyTheUserGets503WithAMessage() throws Exception {
        String id = createInjury();
        runner.exitCode = 1;
        HttpResponse<String> failed = send(
                "POST", "/api/chat", "{\"messages\": [{\"role\": \"user\", \"content\": \"x\"}]}", "application/json");
        assertThat(failed.statusCode()).isEqualTo(503);
        assertThat(JSON.readTree(failed.body()).path("message").asString()).contains("codice 1");
        runner.exitCode = 0;
        runner.answer = "{\"result\": \"non è json\"}";
        assertThat(send("POST", "/api/injuries/" + id + "/advice", "{}", "application/json")
                        .statusCode())
                .isEqualTo(503);
    }

    private HttpResponse<String> send(String method, String path, String body, String contentType) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .header("Cookie", "XSRF-TOKEN=t")
                .header("X-XSRF-TOKEN", "t")
                .header("Content-Type", contentType)
                .method(method, HttpRequest.BodyPublishers.ofString(body))
                .build();
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(request, HttpResponse.BodyHandlers.ofString());
        }
    }
}
