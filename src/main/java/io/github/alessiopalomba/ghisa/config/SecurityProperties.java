package io.github.alessiopalomba.ghisa.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Who may talk to the REST API.
 *
 * @param allowedHosts values of the {@code Host} header accepted on {@code /api} (without port). The default is this
 *                     machine only; a page on another site that tricks the browser into resolving its own name to
 *                     127.0.0.1 (DNS rebinding) sends a different Host and is refused.
 */
@ConfigurationProperties("ghisa.security")
public record SecurityProperties(@DefaultValue({"127.0.0.1", "localhost", "[::1]"}) List<String> allowedHosts) {
}