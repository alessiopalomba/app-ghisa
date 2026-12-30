package io.github.alessiopalomba.ghisa.config;

import io.github.alessiopalomba.ghisa.controller.HevyApiController;
import io.github.alessiopalomba.ghisa.utils.Constants;
import io.github.alessiopalomba.ghisa.utils.RetrySleeper;
import java.net.http.HttpClient;
import java.time.Duration;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(HevyApiProperties.class)
public class HevyApiConfiguration {

    @Bean
    HevyApiController hevyApiController(HevyApiProperties properties) {
        // Without a limit a call that hangs would also hold back «start over», which waits for the sync.
        var factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build());
        factory.setReadTimeout(Duration.ofSeconds(30));
        return new HevyApiController(
                restClientBuilder(properties).requestFactory(factory).build(),
                RetrySleeper.REAL,
                properties.maxRateLimitAttempts());
    }

    /**
     * Base URL plus the API key header. The key is checked when a request is sent, not at
     * startup, so the app can start without it (for example to serve stored metrics).
     */
    public static RestClient.Builder restClientBuilder(HevyApiProperties properties) {
        return RestClient.builder()
                .baseUrl(properties.baseUrl().toString())
                .requestInterceptor((request, body, execution) -> {
                    if (!properties.hasKey()) {
                        throw new IllegalStateException("Hevy API key missing: set HEVY_API_KEY");
                    }
                    request.getHeaders().set(Constants.HEVY_API_KEY_HEADER, properties.key());
                    return execution.execute(request, body);
                });
    }
}
