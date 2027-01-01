package io.github.alessiopalomba.ghisa.controller.supplements;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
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

/** Supplements (ADR 0031) end to end against a real Postgres, with invented data. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class SupplementControllerTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String ID = "66666666-6666-6666-6666-666666666666";
    private static final String OTHER_ID = "77777777-7777-7777-7777-777777777777";
    private static final String CREATINE = """
            {"name": "Creatina inventata", "catalogKey": "creatine_monohydrate", "doseAmount": 5, "doseUnit": "G",
             "timing": "a colazione", "notes": "", "active": true}""";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcClient jdbc;

    @BeforeEach
    void empty() {
        jdbc.sql("DELETE FROM supplement").update();
    }

    @Test
    void aSupplementIsReplacedByItsIdAndDeletedWithItsIntakesOnce() throws Exception {
        read(sendJson(put("/api/supplements/" + ID), CREATINE));
        JsonNode saved = read(sendJson(put("/api/supplements/" + ID), CREATINE.replace("5", "4")));
        assertThat(saved.path("doseAmount").asDouble()).isEqualTo(4);
        assertThat(saved.path("notes").isNull()).isTrue();
        assertThat(saved.path("warning").isNull()).isTrue();
        assertThat(read(send(get("/api/supplements/" + ID)))).isEqualTo(saved);
        assertThat(read(send(get("/api/supplements")))).hasSize(1);

        read(sendJson(put("/api/supplements/days/2026-11-09/" + ID), "{}"));
        assertThat(send(delete("/api/supplements/" + ID)).getStatus()).isEqualTo(204);
        assertThat(send(delete("/api/supplements/" + ID)).getStatus()).isEqualTo(404);
        assertThat(send(get("/api/supplements/" + ID)).getStatus()).isEqualTo(404);
        assertThat(count("supplement_intake")).isZero();
    }

    @Test
    void theDayListsActiveSupplementsAndRemembersWhatWasTaken() throws Exception {
        read(sendJson(put("/api/supplements/" + ID), CREATINE));
        read(sendJson(put("/api/supplements/" + OTHER_ID), "{\"name\": \"Vecchio\", \"active\": false}"));

        read(sendJson(put("/api/supplements/days/2026-11-09/" + ID), "{}"));
        JsonNode day = read(sendJson(put("/api/supplements/days/2026-11-09/" + ID), "{}"));
        assertThat(day.path("date").asString()).isEqualTo("2026-11-09");
        assertThat(day.path("supplements")).hasSize(1);
        assertThat(day.path("supplements").get(0).path("supplement").path("id").asString())
                .isEqualTo(ID);
        assertThat(day.path("supplements").get(0).path("taken").asBoolean()).isTrue();
        assertThat(read(send(get("/api/supplements/days/2026-11-10")))
                        .path("supplements")
                        .get(0)
                        .path("taken")
                        .asBoolean())
                .isFalse();

        JsonNode export = read(send(get("/api/supplements/export")));
        assertThat(export.path("supplements")).hasSize(2);
        assertThat(export.path("intakes")).hasSize(1);
        assertThat(export.path("intakes").get(0).path("supplementId").asString())
                .isEqualTo(ID);

        assertThat(send(delete("/api/supplements/days/2026-11-09/" + ID)).getStatus())
                .isEqualTo(204);
        assertThat(send(delete("/api/supplements/days/2026-11-09/" + ID)).getStatus())
                .isEqualTo(204);
        assertThat(read(send(get("/api/supplements/days/2026-11-09")))
                        .path("supplements")
                        .get(0)
                        .path("taken")
                        .asBoolean())
                .isFalse();
        assertThat(sendJson(put("/api/supplements/days/2026-11-09/99999999-9999-9999-9999-999999999999"), "{}")
                        .getStatus())
                .isEqualTo(404);
    }

    @Test
    void aDoseAboveTheCatalogMaximumIsWarnedAlsoWhenSplitOverTwoEntries() throws Exception {
        String caffeine = "{\"name\": \"Caffe inventata\", \"catalogKey\": \"caffeine\", \"doseAmount\": 250,"
                + " \"doseUnit\": \"MG\"}";
        assertThat(read(sendJson(put("/api/supplements/" + ID), caffeine))
                        .path("warning")
                        .isNull())
                .isTrue();
        assertThat(read(sendJson(put("/api/supplements/" + OTHER_ID), caffeine))
                        .path("warning")
                        .asString())
                .contains("400 mg");
        assertThat(read(send(get("/api/supplements/days/2026-11-09")))
                        .path("supplements")
                        .get(0)
                        .path("supplement")
                        .path("warning")
                        .asString())
                .contains("400 mg");
    }

    @Test
    void theCatalogGivesASourceForEveryClaim() throws Exception {
        JsonNode catalog = read(send(get("/api/supplements/catalog")));
        assertThat(catalog)
                .extracting(e -> e.path("key").asString())
                .containsExactly("creatine_monohydrate", "protein_powder", "caffeine", "vitamin_d", "omega_3");
        for (JsonNode entry : catalog) {
            assertThat(entry.path("evidence")).isNotEmpty();
            assertThat(entry.path("cautions")).isNotEmpty();
            for (String list : new String[] {"evidence", "cautions"}) {
                for (JsonNode claim : entry.path(list)) {
                    assertThat(claim.path("sourceUrl").asString()).startsWith("https://");
                }
            }
            for (String single : new String[] {"usualDose", "maxDaily"}) {
                if (!entry.path(single).isNull()) {
                    assertThat(entry.path(single).path("sourceUrl").asString()).startsWith("https://");
                }
            }
        }
    }

    @Test
    void badInputIs400InItalianAndNothingIsStored() throws Exception {
        for (String body : new String[] {
            CREATINE.replace("Creatina inventata", ""),
            CREATINE.replace("creatine_monohydrate", "other"),
            CREATINE.replace("\"doseAmount\": 5", "\"doseAmount\": 0"),
            CREATINE.replace("\"doseAmount\": 5", "\"doseAmount\": 1e999"),
            CREATINE.replace("\"doseAmount\": 5,", ""),
            CREATINE.replace("\"G\"", "\"KG\""),
            CREATINE.replace("a colazione", "x".repeat(201)),
            "null",
            "nope"
        }) {
            assertThat(sendJson(put("/api/supplements/" + ID), body).getStatus())
                    .as(body)
                    .isEqualTo(400);
        }
        MockHttpServletResponse date = send(get("/api/supplements/days/ieri"));
        assertThat(date.getStatus()).isEqualTo(400);
        assertThat(date.getContentAsString(StandardCharsets.UTF_8)).contains("Data non valida");
        assertThat(sendJson(put("/api/supplements/days/1999-01-01/" + ID), "{}").getStatus())
                .isEqualTo(400);
        assertThat(count("supplement")).isZero();
    }

    private long count(String table) {
        return jdbc.sql("SELECT count(*) FROM " + table).query(Long.class).single();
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
        String text = response.getContentAsString(StandardCharsets.UTF_8);
        assertThat(response.getStatus()).as(text).isEqualTo(200);
        return JSON.readTree(text);
    }
}
