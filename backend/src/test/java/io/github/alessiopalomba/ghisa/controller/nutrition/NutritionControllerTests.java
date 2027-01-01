package io.github.alessiopalomba.ghisa.controller.nutrition;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.LocalDate;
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

/** Nutrition (ADR 0030) end to end against a real Postgres, with invented data. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class NutritionControllerTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String ID = "44444444-4444-4444-4444-444444444444";
    private static final String OTHER_ID = "55555555-5555-5555-5555-555555555555";
    private static final String ENTRY = """
            {"date": "2026-11-09", "meal": "LUNCH", "name": "Riso inventato", "grams": 100,
             "kcal": 350.5, "protein": 7, "carbs": 78, "fat": 1}""";
    private static final String FOOD = """
            {"name": "Riso inventato", "kcal": 350, "protein": 7, "carbs": 78, "fat": 1}""";
    private static final String MEAL = """
            {"name": "Pranzo tipo", "items": [
              {"name": "Riso inventato", "grams": 80, "kcal": 280, "protein": 5.6, "carbs": 62, "fat": 0.8},
              {"name": "Pollo inventato", "grams": 150, "kcal": 165, "protein": 34, "carbs": 0, "fat": 2.5}]}""";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private GhisaProperties properties;

    @Autowired
    private Clock clock;

    @BeforeEach
    void empty() {
        for (String table : new String[] {
            "nutrition_goal", "food", "meal_entry", "saved_meal", "athlete_profile", "hevy_resource_raw"
        }) {
            jdbc.sql("DELETE FROM " + table).update();
        }
    }

    @Test
    void targetsUseTheLatestMeasurementUnlessTheGoalHasAWeight() throws Exception {
        JsonNode none = read(send(get("/api/nutrition/goal")));
        assertThat(none.path("goal").isNull()).isTrue();
        assertThat(none.path("targets").isNull()).isTrue();

        send(json(put("/api/profile"), "{\"sex\": \"MALE\", \"birthYear\": 1996, \"heightCm\": 180}"));
        measurement("2026-10-01", 100);
        measurement("2026-11-01", 80);
        JsonNode saved =
                read(sendJson(put("/api/nutrition/goal"), "{\"goal\": \"MAINTAIN\", \"activityFactor\": 1.5}"));
        assertThat(saved.path("goal").path("goal").asString()).isEqualTo("MAINTAIN");
        assertThat(saved.path("targets").path("protein").asInt()).isEqualTo(144);
        assertThat(saved.path("missing")).isEmpty();
        assertThat(saved.path("notes").isArray()).isTrue();
        assertThat(saved.path("notes")).isEmpty();

        JsonNode own = read(sendJson(
                put("/api/nutrition/goal"), "{\"goal\": \"BULK\", \"activityFactor\": 1.5, \"weightKg\": 70}"));
        assertThat(own.path("targets").path("protein").asInt()).isEqualTo(126);
        assertThat(read(send(get("/api/nutrition/goal")))).isEqualTo(own);
    }

    @Test
    void whatWasEatenLatelyComesOncePerFoodWithItsLatestPortion() throws Exception {
        LocalDate today = LocalDate.now(clock.withZone(properties.zone()));
        String entry = ENTRY.replace("2026-11-09", today.minusDays(3).toString());
        read(sendJson(put("/api/nutrition/entries/" + ID), entry));
        read(sendJson(
                put("/api/nutrition/entries/" + OTHER_ID),
                entry.replace("Riso inventato", "riso INVENTATO")
                        .replace(today.minusDays(3).toString(), today.toString())
                        .replace("\"grams\": 100", "\"grams\": 80")));
        read(sendJson(
                put("/api/nutrition/entries/66666666-6666-6666-6666-666666666666"),
                ENTRY.replace("2026-11-09", today.minusDays(200).toString()).replace("Riso", "Orzo")));

        JsonNode eaten = read(send(get("/api/nutrition/eaten")));

        assertThat(eaten).hasSize(1);
        assertThat(eaten.get(0).path("name").asString()).isEqualTo("riso INVENTATO");
        assertThat(eaten.get(0).path("grams").asDouble()).isEqualTo(80);
    }

    @Test
    void anEntryIsReplacedByItsIdTotalledAndDeletedOnce() throws Exception {
        read(sendJson(put("/api/nutrition/entries/" + ID), ENTRY));
        read(sendJson(put("/api/nutrition/entries/" + ID), ENTRY));
        read(sendJson(put("/api/nutrition/entries/" + OTHER_ID), ENTRY.replace("LUNCH", "DINNER")));

        JsonNode day = read(send(get("/api/nutrition/days/2026-11-09")));
        assertThat(day.path("entries"))
                .extracting(e -> e.path("meal").asString())
                .containsExactly("LUNCH", "DINNER");
        assertThat(day.path("totals").path("kcal").asDouble()).isEqualTo(701);
        assertThat(day.path("totals").path("protein").asDouble()).isEqualTo(14);
        assertThat(day.path("targets").isNull()).isTrue();

        assertThat(send(delete("/api/nutrition/entries/" + ID)).getStatus()).isEqualTo(204);
        assertThat(send(delete("/api/nutrition/entries/" + ID)).getStatus()).isEqualTo(404);
    }

    @Test
    void copyingADayTwiceAddsItOnceWithNewIds() throws Exception {
        read(sendJson(put("/api/nutrition/entries/" + ID), ENTRY));

        read(sendJson(post("/api/nutrition/days/2026-11-10/copy-from/2026-11-09"), "{}"));
        JsonNode copy = read(sendJson(post("/api/nutrition/days/2026-11-10/copy-from/2026-11-09"), "{}"));

        assertThat(copy.path("entries")).hasSize(1);
        assertThat(copy.path("entries").get(0).path("id").asString()).isNotEqualTo(ID);
        assertThat(sendJson(post("/api/nutrition/days/2026-11-10/copy-from/2026-11-10"), "{}")
                        .getStatus())
                .isEqualTo(400);
    }

    @Test
    void foodsAndSavedMealsAreKeptAndAMealIsLoggedOncePerRequest() throws Exception {
        read(sendJson(put("/api/nutrition/foods/" + ID), FOOD));
        read(sendJson(put("/api/nutrition/saved-meals/" + ID), MEAL));
        read(sendJson(put("/api/nutrition/saved-meals/" + ID), MEAL));
        assertThat(read(send(get("/api/nutrition/saved-meals"))).get(0).path("items"))
                .extracting(i -> i.path("name").asString())
                .containsExactly("Riso inventato", "Pollo inventato");

        String log = "{\"requestId\": \"" + OTHER_ID + "\", \"date\": \"2026-11-09\", \"meal\": \"LUNCH\"}";
        read(sendJson(post("/api/nutrition/saved-meals/" + ID + "/log"), log));
        JsonNode day = read(sendJson(post("/api/nutrition/saved-meals/" + ID + "/log"), log));
        assertThat(day.path("entries")).hasSize(2);
        assertThat(day.path("totals").path("kcal").asDouble()).isEqualTo(445);

        // A later change of the food or of the meal leaves the diary as it was.
        read(sendJson(put("/api/nutrition/foods/" + ID), FOOD.replace("350", "400")));
        assertThat(send(delete("/api/nutrition/saved-meals/" + ID)).getStatus()).isEqualTo(204);
        assertThat(read(send(get("/api/nutrition/days/2026-11-09")))
                        .path("totals")
                        .path("kcal")
                        .asDouble())
                .isEqualTo(445);

        JsonNode export = read(send(get("/api/nutrition/export")));
        assertThat(export.path("foods")).hasSize(1);
        assertThat(export.path("entries")).hasSize(2);
        assertThat(export.path("savedMeals")).isEmpty();
        assertThat(export.path("goal").isNull()).isTrue();

        assertThat(send(delete("/api/nutrition/foods/" + ID)).getStatus()).isEqualTo(204);
        assertThat(read(send(get("/api/nutrition/foods")))).isEmpty();
        assertThat(sendJson(post("/api/nutrition/saved-meals/" + ID + "/log"), log)
                        .getStatus())
                .isEqualTo(404);
    }

    @Test
    void badInputIs400InItalianAndNothingIsStored() throws Exception {
        String tomorrowPlusAYear = LocalDate.now(clock).plusYears(2).toString();
        for (String body : new String[] {
            ENTRY.replace("Riso inventato", ""),
            ENTRY.replace("LUNCH", "BRUNCH"),
            ENTRY.replace("\"grams\": 100", "\"grams\": 0"),
            ENTRY.replace("\"grams\": 100", "\"grams\": 1e-300"),
            ENTRY.replace("350.5", "-1"),
            ENTRY.replace("350.5", "1e999"),
            ENTRY.replace("\"fat\": 1", "\"fat\": null"),
            ENTRY.replace("2026-11-09", tomorrowPlusAYear),
            "null",
            "nope"
        }) {
            assertThat(sendJson(put("/api/nutrition/entries/" + ID), body).getStatus())
                    .as(body)
                    .isEqualTo(400);
        }
        for (String body : new String[] {
            "{\"activityFactor\": 1.5}",
            "{\"goal\": \"CUT\", \"activityFactor\": 3}",
            "{\"goal\": \"CUT\", \"activityFactor\": 1.5, \"manualKcal\": 1199}"
        }) {
            assertThat(sendJson(put("/api/nutrition/goal"), body).getStatus())
                    .as(body)
                    .isEqualTo(400);
        }
        assertThat(sendJson(put("/api/nutrition/foods/" + ID), FOOD.replace("350", "901"))
                        .getStatus())
                .isEqualTo(400);
        assertThat(sendJson(put("/api/nutrition/saved-meals/" + ID), "{\"name\": \"x\", \"items\": []}")
                        .getStatus())
                .isEqualTo(400);
        MockHttpServletResponse date = send(get("/api/nutrition/days/ieri"));
        assertThat(date.getStatus()).isEqualTo(400);
        assertThat(date.getContentAsString(StandardCharsets.UTF_8)).contains("Data non valida");
        for (String table : new String[] {"nutrition_goal", "food", "meal_entry", "saved_meal"}) {
            assertThat(jdbc.sql("SELECT count(*) FROM " + table)
                            .query(Long.class)
                            .single())
                    .as(table)
                    .isZero();
        }
    }

    private void measurement(String date, int kg) {
        jdbc.sql("""
                INSERT INTO hevy_resource_raw (user_id, kind, hevy_id, payload, synced_at)
                VALUES (?, 'BODY_MEASUREMENT', ?, CAST(? AS jsonb), now())
                """)
                .param(properties.userId())
                .param(date)
                .param("{\"date\": \"" + date + "\", \"weight_kg\": " + kg + "}")
                .update();
    }

    private static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request, String body) {
        return request.contentType(MediaType.APPLICATION_JSON).content(body);
    }

    private MockHttpServletResponse sendJson(MockHttpServletRequestBuilder request, String body) throws Exception {
        return send(json(request, body));
    }

    private MockHttpServletResponse send(MockHttpServletRequestBuilder request) throws Exception {
        return mvc.perform(request.header("Host", "localhost").with(csrf()))
                .andReturn()
                .getResponse();
    }

    private static JsonNode read(MockHttpServletResponse response) throws Exception {
        String text = response.getContentAsString(StandardCharsets.UTF_8);
        assertThat(response.getStatus()).as(text).isEqualTo(200);
        return JSON.readTree(text);
    }
}
