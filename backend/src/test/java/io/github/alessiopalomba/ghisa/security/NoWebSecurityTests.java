package io.github.alessiopalomba.ghisa.security;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.security.web.SecurityFilterChain;

/** Started with no web server and no Google credentials, the app must not be stopped by security. */
class NoWebSecurityTests {

    private final ApplicationContextRunner nonWebApp = new ApplicationContextRunner();

    @Test
    void theLoginConfigDoesNotApplyWithoutAWebServerEvenWithTheLoginOn() {
        nonWebApp
                .withUserConfiguration(LoginSecurityConfig.class)
                .withPropertyValues("ghisa.security.login=true")
                .run(context -> {
                    assertThat(context).hasNotFailed();
                    assertThat(context.getBeanNamesForType(SecurityFilterChain.class))
                            .isEmpty();
                });
    }

    @Test
    void theLocalOnlyConfigDoesNotApplyWithoutAWebServerEither() {
        nonWebApp
                .withUserConfiguration(LocalOnlySecurityConfig.class)
                .withPropertyValues("ghisa.security.login=false")
                .run(context -> {
                    assertThat(context).hasNotFailed();
                    assertThat(context.getBeanNamesForType(SecurityFilterChain.class))
                            .isEmpty();
                });
    }
}
