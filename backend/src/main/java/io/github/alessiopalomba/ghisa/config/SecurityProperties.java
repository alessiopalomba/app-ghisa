package io.github.alessiopalomba.ghisa.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Who may talk to the REST API.
 *
 * @param allowedHosts values of the {@code Host} header accepted on {@code /api} (without port). The default is this
 *                     machine only; a page on another site that tricks the browser into resolving its own name to
 *                     127.0.0.1 (DNS rebinding) sends a different Host and is refused. Add the {@code .ts.net} name
 *                     of the machine to reach the app through Tailscale (ADR 0021).
 * @param login        true (the default): every request needs a login with Google, and the app does not start without
 *                     the Google credentials. false: no login, for development on this machine only; requests that
 *                     come through a proxy are refused then (ADR 0021).
 * @param adminEmail   the Google address of the administrator, created at startup; blank for none
 * @param signupOpen   true (the default): a person with a verified Google email who is not known yet gets an account
 *                     at the first login, with the role USER. false: only those already in {@code app_user} (ADR 0021)
 * @param publicUrl    the address the user types in the browser, for the return address of the Google login (for
 *                     example the {@code https://...ts.net} of Tailscale); blank: taken from the request
 */
@ConfigurationProperties("ghisa.security")
public record SecurityProperties(
        @DefaultValue({"127.0.0.1", "localhost", "[::1]"}) List<String> allowedHosts,
        @DefaultValue("true") boolean login,
        @DefaultValue("") String adminEmail,
        @DefaultValue("") String publicUrl,
        @DefaultValue("true") boolean signupOpen) {}
