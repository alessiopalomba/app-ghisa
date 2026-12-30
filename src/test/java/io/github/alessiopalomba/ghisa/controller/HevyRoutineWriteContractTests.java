package io.github.alessiopalomba.ghisa.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import io.github.alessiopalomba.ghisa.config.HevyApiConfiguration;
import io.github.alessiopalomba.ghisa.config.HevyApiProperties;
import io.github.alessiopalomba.ghisa.exception.HevyApiException;
import io.github.alessiopalomba.ghisa.exception.HevyRateLimitExceededException;
import io.github.alessiopalomba.ghisa.model.dto.HevyResourceDto;
import io.github.alessiopalomba.ghisa.utils.Constants;
import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.OptionalInt;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

/** Reading one routine and replacing it on Hevy (ADR 0018), against responses shaped like Hevy's spec (invented data). No real Hevy call. */
class HevyRoutineWriteContractTests {

    private static final String BASE = "https://hevy.test";
    private static final String ROUTINE_URL = BASE + "/v1/routines/r-0001";
    // Not a real key: an all-zero UUID, the format Hevy documents for the header.
    private static final String FAKE_KEY = "00000000-0000-0000-0000-000000000000";
    private static final String ROUTINE =
            "{\"id\": \"r-0001\", \"title\": \"Invented\", \"updated_at\": \"2026-12-23T12:00:00Z\", \"exercises\": []}";

    private final List<Duration> sleeps = new ArrayList<>();
    private MockRestServiceServer server;

    private HevyApiController controller(int maxAttempts) {
        RestClient.Builder builder =
                HevyApiConfiguration.restClientBuilder(new HevyApiProperties(URI.create(BASE), FAKE_KEY, maxAttempts));
        server = MockRestServiceServer.bindTo(builder).build();
        return new HevyApiController(builder.build(), sleeps::add, maxAttempts);
    }

    @Test
    void fetchRoutineReadsOneRoutineWithItsUpdateTime() {
        HevyApiController controller = controller(5);
        server.expect(requestTo(ROUTINE_URL))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header(Constants.HEVY_API_KEY_HEADER, FAKE_KEY))
                .andRespond(withSuccess("{\"routine\": " + ROUTINE + "}", MediaType.APPLICATION_JSON));

        HevyResourceDto routine = controller.fetchRoutine("r-0001");

        server.verify();
        assertThat(routine.id()).isEqualTo("r-0001");
        assertThat(routine.updatedAt()).isEqualTo(Instant.parse("2026-12-23T12:00:00Z"));
        assertThat(routine.rawJson()).contains("\"title\":\"Invented\"");
    }

    @Test
    void updateRoutineSendsAPutWithJsonAndTheKeyAndReturnsTheNewRoutine() {
        HevyApiController controller = controller(5);
        String body = "{\"routine\":{\"title\":\"Invented\",\"exercises\":[]}}";
        server.expect(requestTo(ROUTINE_URL))
                .andExpect(method(HttpMethod.PUT))
                .andExpect(header(Constants.HEVY_API_KEY_HEADER, FAKE_KEY))
                .andExpect(header(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE))
                .andExpect(content().string(body))
                .andRespond(withSuccess("{\"routine\": " + ROUTINE + "}", MediaType.APPLICATION_JSON));

        HevyResourceDto updated = controller.updateRoutine("r-0001", body);

        server.verify();
        assertThat(updated.updatedAt()).isEqualTo(Instant.parse("2026-12-23T12:00:00Z"));
    }

    @Test
    void anAnswerWithAOneElementArrayIsAccepted() {
        HevyApiController controller = controller(5);
        server.expect(requestTo(ROUTINE_URL))
                .andRespond(withSuccess("{\"routine\": [" + ROUTINE + "]}", MediaType.APPLICATION_JSON));

        assertThat(controller.fetchRoutine("r-0001").id()).isEqualTo("r-0001");
    }

    @Test
    void anAnswerWithSeveralRoutinesOrNoneIsAnError() {
        HevyApiController controller = controller(5);
        server.expect(requestTo(ROUTINE_URL))
                .andRespond(
                        withSuccess("{\"routine\": [" + ROUTINE + "," + ROUTINE + "]}", MediaType.APPLICATION_JSON));
        assertThatThrownBy(() -> controller.fetchRoutine("r-0001"))
                .isInstanceOf(HevyApiException.class)
                .hasMessageContaining("2 routines");

        HevyApiController other = controller(5);
        server.expect(requestTo(ROUTINE_URL)).andRespond(withSuccess("{}", MediaType.APPLICATION_JSON));
        assertThatThrownBy(() -> other.fetchRoutine("r-0001"))
                .isInstanceOf(HevyApiException.class)
                .hasMessageContaining("routine");

        HevyApiController unreadable = controller(5);
        server.expect(requestTo(ROUTINE_URL)).andRespond(withSuccess("<html>", MediaType.TEXT_HTML));
        assertThatThrownBy(() -> unreadable.fetchRoutine("r-0001"))
                .isInstanceOf(HevyApiException.class)
                .hasMessageContaining("unreadable");
    }

    @Test
    void updateRetriesAfterRateLimitingAndThenSucceeds() {
        HevyApiController controller = controller(5);
        HttpHeaders retryAfter = new HttpHeaders();
        retryAfter.set(HttpHeaders.RETRY_AFTER, "3");
        server.expect(requestTo(ROUTINE_URL))
                .andExpect(method(HttpMethod.PUT))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS).headers(retryAfter));
        server.expect(requestTo(ROUTINE_URL))
                .andExpect(method(HttpMethod.PUT))
                .andRespond(withSuccess("{\"routine\": " + ROUTINE + "}", MediaType.APPLICATION_JSON));

        assertThat(controller.updateRoutine("r-0001", "{}").id()).isEqualTo("r-0001");
        server.verify();
        assertThat(sleeps).containsExactly(Duration.ofSeconds(3));
    }

    @Test
    void updateGivesUpAfterTheConfiguredAttempts() {
        HevyApiController controller = controller(2);
        server.expect(org.springframework.test.web.client.ExpectedCount.times(2), requestTo(ROUTINE_URL))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));

        assertThatThrownBy(() -> controller.updateRoutine("r-0001", "{}"))
                .isInstanceOf(HevyRateLimitExceededException.class);
    }

    @Test
    void refusalsCarryTheStatusButNeverTheKeyOrTheBody() {
        HevyApiController controller = controller(5);
        server.expect(requestTo(ROUTINE_URL))
                .andExpect(method(HttpMethod.PUT))
                .andRespond(withStatus(HttpStatus.BAD_REQUEST)
                        .body("{\"error\": \"secret details \" }")
                        .contentType(MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> controller.updateRoutine("r-0001", "{}"))
                .isInstanceOf(HevyApiException.class)
                .hasMessageContaining("400")
                .hasMessageNotContaining(FAKE_KEY)
                .hasMessageNotContaining("secret")
                .extracting(e -> ((HevyApiException) e).statusCode())
                .isEqualTo(OptionalInt.of(400));
        assertThat(sleeps).isEmpty();
    }

    @Test
    void anIdWithPathCharactersStaysOneSegmentOfTheUrl() {
        HevyApiController controller = controller(5);
        server.expect(requestTo(BASE + "/v1/routines/..%2Fadmin"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess("{\"routine\": " + ROUTINE + "}", MediaType.APPLICATION_JSON));
        server.expect(requestTo(BASE + "/v1/routines/a%3Fb%23c"))
                .andExpect(method(HttpMethod.PUT))
                .andRespond(withSuccess("{\"routine\": " + ROUTINE + "}", MediaType.APPLICATION_JSON));

        controller.fetchRoutine("../admin");
        controller.updateRoutine("a?b#c", "{}");

        server.verify();
    }

    @Test
    void createSendsAPostOnceAndReturnsTheNewRoutine() {
        HevyApiController controller = controller(5);
        server.expect(requestTo(BASE + "/v1/routines"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header(Constants.HEVY_API_KEY_HEADER, FAKE_KEY))
                .andExpect(header(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE))
                .andExpect(content().string("{\"routine\":{}}"))
                .andRespond(withStatus(HttpStatus.CREATED)
                        .body("{\"routine\": " + ROUTINE + "}")
                        .contentType(MediaType.APPLICATION_JSON));

        HevyResourceDto created = controller.createRoutine("{\"routine\":{}}");

        server.verify();
        assertThat(created.id()).isEqualTo("r-0001");
        assertThat(sleeps).isEmpty();
    }

    @Test
    void aCreationIsNeverRetriedEvenAfterRateLimiting() {
        HevyApiController controller = controller(5);
        server.expect(requestTo(BASE + "/v1/routines"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));

        assertThatThrownBy(() -> controller.createRoutine("{}"))
                .isInstanceOf(HevyRateLimitExceededException.class)
                .hasMessageContaining("nothing was created");

        server.verify();
        assertThat(sleeps).isEmpty();
    }

    @Test
    void aRefusedCreationCarriesTheStatusOnly() {
        HevyApiController controller = controller(5);
        server.expect(requestTo(BASE + "/v1/routines"))
                .andRespond(withStatus(HttpStatus.BAD_REQUEST)
                        .body("{\"error\": \"secret details\"}")
                        .contentType(MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> controller.createRoutine("{}"))
                .isInstanceOf(HevyApiException.class)
                .hasMessageContaining("400")
                .hasMessageNotContaining("secret")
                .extracting(e -> ((HevyApiException) e).statusCode())
                .isEqualTo(OptionalInt.of(400));
    }

    @Test
    void aMissingRoutineIsA404() {
        HevyApiController controller = controller(5);
        server.expect(requestTo(ROUTINE_URL)).andRespond(withStatus(HttpStatus.NOT_FOUND));

        assertThatThrownBy(() -> controller.fetchRoutine("r-0001"))
                .isInstanceOf(HevyApiException.class)
                .extracting(e -> ((HevyApiException) e).statusCode())
                .isEqualTo(OptionalInt.of(404));
    }
}
