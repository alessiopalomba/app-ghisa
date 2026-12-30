package io.github.alessiopalomba.ghisa.controller.hevy;

import io.github.alessiopalomba.ghisa.exception.HevyApiException;
import io.github.alessiopalomba.ghisa.exception.HevyRateLimitExceededException;
import io.github.alessiopalomba.ghisa.utils.RateLimitRetryPolicy;
import io.github.alessiopalomba.ghisa.utils.RetrySleeper;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;
import java.util.function.Supplier;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;

/**
 * Sends one request to Hevy and returns the body of a successful answer: a page of a list, one object, or the
 * result of a change. While Hevy answers 429 it waits and retries as {@link RateLimitRetryPolicy} says; any other
 * non-2xx status is an error.
 * <p>
 * Public only because Java cannot share package-private classes with the parent package: use it only from
 * {@code HevyApiController} ({@code LayerDependencyTests} checks it).
 */
public class HevyHttpClient {

    private final RestClient restClient;
    private final RetrySleeper sleeper;
    private final RateLimitRetryPolicy retryPolicy;

    public HevyHttpClient(RestClient restClient, RetrySleeper sleeper, RateLimitRetryPolicy retryPolicy) {
        this.restClient = restClient;
        this.sleeper = sleeper;
        this.retryPolicy = retryPolicy;
    }

    /** Body of the given page, as text. */
    public String getPage(String path, Map<String, String> query, int page, int pageSize) {
        return withRetry(
                path,
                () -> restClient
                        .get()
                        .uri(builder -> {
                            builder.path(path).queryParam("page", page).queryParam("pageSize", pageSize);
                            query.forEach(builder::queryParam);
                            return builder.build();
                        })
                        .exchange((request, res) -> response(res)));
    }

    /**
     * Body of one object, as text. The path is a template such as {@code /v1/routines/{id}}: the variables are encoded
     * into one path segment each, so a value can never add or climb path segments.
     */
    public String get(String path, String... uriVariables) {
        return withRetry(
                path,
                () -> restClient.get().uri(path, (Object[]) uriVariables).exchange((request, res) -> response(res)));
    }

    /** Replaces an object with the given JSON and returns Hevy's answer as text. Not for creations: they are not repeatable. */
    public String put(String path, String jsonBody, String... uriVariables) {
        return withRetry(
                path,
                () -> restClient
                        .method(HttpMethod.PUT)
                        .uri(path, (Object[]) uriVariables)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(jsonBody)
                        .exchange((request, res) -> response(res)));
    }

    /**
     * Sends a creation once and never again: a repeated creation could make two. A 429 means Hevy did nothing, so the
     * caller can try again later.
     */
    public String post(String path, String jsonBody) {
        Response response = restClient
                .post()
                .uri(path)
                .contentType(MediaType.APPLICATION_JSON)
                .body(jsonBody)
                .exchange((request, res) -> response(res));
        if (response.status().isSameCodeAs(HttpStatus.TOO_MANY_REQUESTS)) {
            throw new HevyRateLimitExceededException(
                    "Hevy rate limit on " + path + ": nothing was created, try again later");
        }
        return successfulBody(path, response);
    }

    private String withRetry(String path, Supplier<Response> send) {
        for (int attempt = 1; ; attempt++) {
            Response response = send.get();
            if (!response.status().isSameCodeAs(HttpStatus.TOO_MANY_REQUESTS)) {
                return successfulBody(path, response);
            }
            if (!retryPolicy.canRetryAfter(attempt)) {
                throw new HevyRateLimitExceededException(
                        "Hevy rate limit on " + path + " after " + attempt + " attempts");
            }
            pause(retryPolicy.delayAfter(response.retryAfter(), attempt));
        }
    }

    private static Response response(RestClient.RequestHeadersSpec.ConvertibleClientHttpResponse res)
            throws java.io.IOException {
        return new Response(
                res.getStatusCode(),
                res.getHeaders().getFirst(HttpHeaders.RETRY_AFTER),
                new String(res.getBody().readAllBytes(), StandardCharsets.UTF_8));
    }

    private static String successfulBody(String path, Response response) {
        if (!response.status().is2xxSuccessful()) {
            throw new HevyApiException(
                    "Hevy answered HTTP " + response.status().value() + " on " + path,
                    response.status().value());
        }
        return response.body();
    }

    private void pause(Duration delay) {
        try {
            sleeper.sleep(delay);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new HevyApiException("Interrupted while waiting for the Hevy rate limit", e);
        }
    }

    private record Response(HttpStatusCode status, String retryAfter, String body) {}
}
