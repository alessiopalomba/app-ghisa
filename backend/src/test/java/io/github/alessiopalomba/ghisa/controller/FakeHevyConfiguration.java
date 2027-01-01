package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.config.HevyApiConfiguration;
import io.github.alessiopalomba.ghisa.config.HevyApiProperties;
import java.net.URI;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

/**
 * Replaces the Hevy client of the running app with one that talks to a {@link MockRestServiceServer}: no real Hevy call.
 * Each Spring context gets its own server, injected as {@link FakeHevy}: a shared static would be overwritten by the
 * context created last when several test classes run in one JVM (as under PIT).
 */
@TestConfiguration
public class FakeHevyConfiguration {

    static final String BASE = "https://hevy.test";
    // Not a real key: an all-zero UUID, the format Hevy documents for the header.
    static final String FAKE_KEY = "00000000-0000-0000-0000-000000000000";

    /** The mock server and the client bound to it; tests set their expectations on the server after {@code reset()}. */
    public record FakeHevy(MockRestServiceServer server, HevyApiController controller) {}

    @Bean
    FakeHevy fakeHevy() {
        RestClient.Builder builder =
                HevyApiConfiguration.restClientBuilder(new HevyApiProperties(URI.create(BASE), FAKE_KEY, 3));
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        return new FakeHevy(server, new HevyApiController(builder.build(), delay -> {}, 3));
    }

    @Bean
    @Primary
    HevyApiController fakeHevyApi(FakeHevy fakeHevy) {
        return fakeHevy.controller();
    }
}
