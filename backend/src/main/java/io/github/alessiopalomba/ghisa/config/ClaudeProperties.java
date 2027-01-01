package io.github.alessiopalomba.ghisa.config;

import java.math.BigDecimal;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * How the backend runs Claude Code on this machine (ADR 0017).
 *
 * @param command      the program to run; {@code claude} must be on the PATH, already signed in by the user
 * @param timeout      how long one answer may take before the process is killed
 * @param maxBudgetUsd spending cap for one call, passed to Claude Code
 * @param workDir      empty folder the process starts in, so it finds no project files; blank means {@code .ghisa/claude-work} in the user's home folder
 */
@ConfigurationProperties("ghisa.claude")
public record ClaudeProperties(
        @DefaultValue("claude") String command,
        @DefaultValue("PT3M") Duration timeout,
        @DefaultValue("0.5") BigDecimal maxBudgetUsd,
        @DefaultValue("") String workDir) {}
