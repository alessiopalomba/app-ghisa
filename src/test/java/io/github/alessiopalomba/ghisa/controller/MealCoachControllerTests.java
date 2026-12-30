package io.github.alessiopalomba.ghisa.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The coach at meal times end to end: real Postgres, a fake Claude Code process, invented data. */
@SpringBootTest
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, MealCoachControllerTests.FakeClaude.class})
class MealCoachControllerTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final ZoneId ROME = ZoneId.of("Europe/Rome");
    private static final String SUPPLEMENT = "88888888-8888-8888-8888-888888888888";
    private static final String DISH = """
            {"name": "Riso e pollo", "ingredients": [{"name": "Riso", "grams": 80}, {"name": "Pollo", "grams": 150}],
             "steps": ["Cuoci il riso.", "Cuoci il pollo.", "Unisci."], "kcal": 500, "protein": 40, "carbs": 60,
             "fat": 8}""";

    static final class FakeRunner extends CommandRunner {
        final List<String> stdins = new CopyOnWriteArrayList<>();
        final List<List<String>> commands = new CopyOnWriteArrayList<>();
        volatile String dish = DISH;
        volatile int exitCode = 0;
        volatile CountDownLatch hold;

        @Override
        Result run(List<String> command, String stdin, Path workDir, Duration timeout, Set<String> removedEnv) {
            commands.add(command);
            stdins.add(stdin);
            if (hold != null) {
                try {
                    hold.await(20, TimeUnit.SECONDS);
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
            }
            String text = "{\"main\": " + dish + ", \"quick\": " + dish + ", \"supplements\": [1]}";
            return new Result(exitCode, "{\"result\": " + JSON.writeValueAsString(text) + "}");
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

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private FakeRunner runner;

    @BeforeEach
    void reset() {
        for (String table :
                new String[] {"meal_suggestion", "meal_preference", "meal_time", "wake_time", "meal_entry", "supplement"
                }) {
            jdbc.sql("DELETE FROM " + table).update();
        }
        runner.stdins.clear();
        runner.commands.clear();
        runner.dish = DISH;
        runner.exitCode = 0;
        runner.hold = null;
    }

    private static LocalTime now() {
        return LocalTime.now(ROME).truncatedTo(ChronoUnit.MINUTES);
    }

    private void mealNow() throws Exception {
        read(sendJson(put("/api/day-times"), "{\"meals\": [{\"name\": \"Pranzo\", \"time\": \"" + now() + "\"}]}"));
    }

    private void preferences(String allergies, boolean onRequest) throws Exception {
        read(sendJson(
                put("/api/meal-coach/preferences"),
                "{\"allergies\": \"" + allergies + "\", \"avoid\": \"cipolla\", \"cookingMinutes\": 20,"
                        + " \"onRequestOnly\": " + onRequest + "}"));
    }

    private JsonNode open(boolean ask, boolean another) throws Exception {
        return read(sendJson(post("/api/meal-coach/now"), "{\"ask\": " + ask + ", \"another\": " + another + "}"));
    }

    @Test
    void withoutMealTimesOrAnswersClaudeIsNotAsked() throws Exception {
        assertThat(open(false, false).path("state").asString()).isEqualTo("NO_TIMES");
        read(sendJson(
                put("/api/day-times"),
                "{\"meals\": [{\"name\": \"Cena\", \"time\": \"" + now().plusHours(5) + "\"}]}"));
        assertThat(open(true, false).path("state").asString()).isEqualTo("OUTSIDE");
        mealNow();
        assertThat(open(false, false).path("state").asString()).isEqualTo("SETUP");
        assertThat(read(send(get("/api/meal-coach/preferences")))
                        .path("preferences")
                        .isNull())
                .isTrue();
        preferences("", true);
        assertThat(open(false, false).path("state").asString()).isEqualTo("ON_REQUEST");
        assertThat(send(get("/api/meal-coach/now")).getStatus()).isEqualTo(405);
        assertThat(runner.stdins).isEmpty();
        assertThat(open(true, false).path("state").asString()).isEqualTo("READY");
        assertThat(runner.stdins).hasSize(1);
    }

    @Test
    void onePromptForAMealWithTheSmallModelAndAnotherOnlyUpToTheCeiling() throws Exception {
        mealNow();
        preferences("arachidi", false);
        read(sendJson(put("/api/supplements/" + SUPPLEMENT), "{\"name\": \"Creatina inventata\"}"));

        JsonNode box = open(false, false);
        assertThat(box.path("state").asString()).isEqualTo("READY");
        assertThat(box.path("meal").asString()).isEqualTo("Pranzo");
        assertThat(box.path("main").path("steps")).hasSize(3);
        assertThat(box.path("supplements")).hasSize(1);
        open(false, false);
        open(true, false);
        assertThat(runner.stdins).hasSize(1);
        assertThat(runner.commands.getFirst()).containsSequence("--model", "haiku");
        assertThat(runner.stdins.getFirst())
                .contains("ALLERGIE E INTOLLERANZE: arachidi")
                .contains("CIBI DA EVITARE: cipolla")
                .contains("1. Creatina inventata");

        for (int i = 0; i < 5; i++) {
            open(true, true);
        }
        JsonNode over = open(true, true);
        assertThat(runner.stdins).hasSize(6);
        assertThat(over.path("state").asString()).isEqualTo("READY");
        assertThat(over.path("othersLeft").asInt()).isZero();
        assertThat(over.path("message").asString()).contains("Hai finito");
    }

    @Test
    void twoTabsAtOnceMakeOneCall() throws Exception {
        mealNow();
        preferences("", false);
        runner.hold = new CountDownLatch(1);
        CompletableFuture<JsonNode> first = CompletableFuture.supplyAsync(() -> {
            try {
                return open(false, false);
            } catch (Exception e) {
                throw new IllegalStateException(e);
            }
        });
        for (int i = 0; runner.stdins.isEmpty() && i < 200; i++) {
            Thread.sleep(50);
        }
        assertThat(open(false, false).path("state").asString()).isEqualTo("PENDING");
        assertThat(open(true, true).path("state").asString()).isEqualTo("PENDING");
        runner.hold.countDown();
        assertThat(first.get(30, TimeUnit.SECONDS).path("state").asString()).isEqualTo("READY");
        assertThat(runner.stdins).hasSize(1);
    }

    @Test
    void aFailureIsSaidAndNotRetriedByItself() throws Exception {
        mealNow();
        preferences("", false);
        runner.exitCode = 1;
        JsonNode box = open(false, false);
        assertThat(box.path("state").asString()).isEqualTo("FAILED");
        assertThat(box.path("message").asString()).contains("Claude");
        assertThat(open(false, false).path("state").asString()).isEqualTo("FAILED");
        assertThat(runner.stdins).hasSize(1);
        runner.exitCode = 0;
        assertThat(open(true, true).path("state").asString()).isEqualTo("READY");
        // A failed «another» keeps what was there.
        runner.exitCode = 1;
        JsonNode kept = open(true, true);
        assertThat(kept.path("state").asString()).isEqualTo("READY");
        assertThat(kept.path("message").asString()).isNotEmpty();
    }

    @Test
    void aMalformedAnswerOrOneWithAnAllergenIsThrownAway() throws Exception {
        mealNow();
        preferences("riso", false);
        JsonNode box = open(false, false);
        assertThat(box.path("state").asString()).isEqualTo("FAILED");
        assertThat(box.path("message").asString()).contains("allergene");
        assertThat(box.path("main").isNull()).isTrue();
        runner.dish = "{\"name\": \"x\"}";
        assertThat(open(true, true).path("message").asString()).contains("formato");
    }

    @Test
    void anAllergyDeclaredLaterHidesTheStoredProposal() throws Exception {
        mealNow();
        preferences("", false);
        open(false, false);
        preferences("pollo", false);
        JsonNode box = open(false, false);
        assertThat(box.path("state").asString()).isEqualTo("FAILED");
        assertThat(box.path("main").isNull()).isTrue();
        assertThat(runner.stdins).hasSize(1);
    }

    @Test
    void eatenGoesToTheDiaryOnceAndTicksTheSupplements() throws Exception {
        mealNow();
        preferences("", false);
        read(sendJson(put("/api/supplements/" + SUPPLEMENT), "{\"name\": \"Creatina inventata\"}"));
        JsonNode box = open(false, false);
        String eaten = "{\"date\": \"" + box.path("date").asString() + "\", \"time\": \""
                + box.path("time").asString() + "\", \"name\": \"Riso e pollo\", \"grams\": 230, \"kcal\": 480,"
                + " \"protein\": 40, \"carbs\": 60, \"fat\": 8}";
        assertThat(sendJson(post("/api/meal-coach/eaten"), eaten).getStatus()).isEqualTo(204);
        assertThat(sendJson(post("/api/meal-coach/eaten"), eaten).getStatus()).isEqualTo(204);

        String day = box.path("date").asString().compareTo(LocalDate.now(ROME).toString()) > 0
                ? LocalDate.now(ROME).toString()
                : box.path("date").asString();
        JsonNode diary = read(send(get("/api/nutrition/days/" + day)));
        assertThat(diary.path("entries")).hasSize(1);
        assertThat(diary.path("entries").get(0).path("meal").asString()).isEqualTo("LUNCH");
        assertThat(diary.path("entries").get(0).path("kcal").asDouble()).isEqualTo(480);
        assertThat(read(send(get("/api/supplements/days/" + day)))
                        .path("supplements")
                        .get(0)
                        .path("taken")
                        .asBoolean())
                .isTrue();
        JsonNode after = open(false, false);
        assertThat(after.path("eaten").asBoolean()).isTrue();
        assertThat(open(true, true).path("eaten").asBoolean()).isTrue();
        assertThat(runner.stdins).hasSize(1);

        assertThat(sendJson(
                                post("/api/meal-coach/eaten"),
                                eaten.replace(box.path("time").asString(), "03:33"))
                        .getStatus())
                .isEqualTo(404);
    }

    @Test
    void exportCarriesTheNewTablesAndTheResetEmptiesThem() throws Exception {
        mealNow();
        preferences("arachidi", false);
        open(false, false);
        JsonNode export = read(send(get("/api/account/export")));
        assertThat(export.path("meal_preference")).hasSize(1);
        assertThat(export.path("meal_suggestion")).hasSize(1);
        assertThat(sendJson(post("/api/account/reset"), "{\"confirm\": \"CANCELLA\"}")
                        .getStatus())
                .isLessThan(300);
        assertThat(read(send(get("/api/meal-coach/preferences")))
                        .path("preferences")
                        .isNull())
                .isTrue();
        assertThat(jdbc.sql("SELECT count(*) FROM meal_suggestion")
                        .query(Long.class)
                        .single())
                .isZero();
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
