package io.github.alessiopalomba.ghisa.controller.coach;

import io.github.alessiopalomba.ghisa.config.ClaudeProperties;
import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import io.github.alessiopalomba.ghisa.model.coach.ClaudeTask;
import io.github.alessiopalomba.ghisa.model.dto.coach.ClaudeAnswerDto;
import io.github.alessiopalomba.ghisa.service.coach.CommandRunner;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Set;
import java.util.concurrent.Semaphore;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * The client of Claude Code on this machine (ADR 0017). It runs {@code claude -p} with <b>no tools at all</b> and
 * no saved session: everything Claude knows comes in the text we send on standard input, and it can touch nothing.
 * One call at a time. The secrets of this app are removed from the environment of the process.
 */
@Component
public class ClaudeCodeApiController {

    private static final Logger LOG = LoggerFactory.getLogger(ClaudeCodeApiController.class);
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final Set<String> SECRETS = Set.of(
            "HEVY_API_KEY", "GHISA_DB_PASSWORD", "SPRING_DATASOURCE_PASSWORD", "GOOGLE_CLIENT_SECRET", "SONAR_TOKEN");

    private final ClaudeProperties properties;
    private final CommandRunner runner;
    private final Semaphore oneAtATime = new Semaphore(1);

    ClaudeCodeApiController(ClaudeProperties properties, CommandRunner runner) {
        this.properties = properties;
        this.runner = runner;
    }

    /** {@code systemPrompt} is fixed text from this app; {@code prompt} goes on standard input. */
    public ClaudeAnswerDto ask(ClaudeTask task, String systemPrompt, String prompt) {
        if (!oneAtATime.tryAcquire()) {
            throw new ClaudeUnavailableException(
                    "Il coach sta già rispondendo a un'altra richiesta: riprova tra poco.");
        }
        try {
            CommandRunner.Result result =
                    runner.run(command(task, systemPrompt), prompt, workDir(), properties.timeout(), SECRETS);
            if (result.exitCode() != 0) {
                throw new ClaudeUnavailableException("Il coach ha dato errore (codice " + result.exitCode()
                        + "): hai fatto l'accesso con il tuo account?");
            }
            return parse(task, result.output());
        } finally {
            oneAtATime.release();
        }
    }

    /** {@code --system-prompt} replaces Claude Code's own instructions, which this app has no use for and would pay for. */
    List<String> command(ClaudeTask task, String systemPrompt) {
        return List.of(
                properties.command(),
                "-p",
                "--output-format",
                "json",
                "--tools",
                "",
                "--permission-mode",
                "dontAsk",
                "--no-session-persistence",
                "--strict-mcp-config",
                "--disable-slash-commands",
                "--setting-sources",
                "",
                "--model",
                task.model(),
                "--effort",
                task.effort(),
                "--max-budget-usd",
                properties.maxBudgetUsd().toPlainString(),
                "--system-prompt",
                systemPrompt);
    }

    private Path workDir() {
        // The user's own home, not the shared temp dir: other local users cannot read it (CodeQL: temp-dir disclosure).
        Path dir = properties.workDir().isBlank()
                ? Path.of(System.getProperty("user.home"), ".ghisa", "claude-work")
                : Path.of(properties.workDir());
        try {
            return Files.createDirectories(dir);
        } catch (IOException e) {
            throw new ClaudeUnavailableException("Non riesco a creare la cartella di lavoro del coach.");
        }
    }

    /**
     * Numbers only, never text: what each kind of request costs, to decide where to save.
     * shortcut: a log line, gone when the container is recreated; a table if the history is needed.
     */
    private static void logUsage(ClaudeTask task, JsonNode root, double cost) {
        JsonNode usage = root.path("usage");
        LOG.info(
                "Claude {} model={} in={} cacheRead={} cacheWrite={} out={} costUsd={} ms={}",
                task,
                task.model(),
                usage.path("input_tokens").asLong(0),
                usage.path("cache_read_input_tokens").asLong(0),
                usage.path("cache_creation_input_tokens").asLong(0),
                usage.path("output_tokens").asLong(0),
                cost,
                root.path("duration_ms").asLong(0));
    }

    private static ClaudeAnswerDto parse(ClaudeTask task, String output) {
        try {
            JsonNode root = JSON.readTree(output);
            if (root.path("is_error").asBoolean(false) || !root.path("result").isString()) {
                throw new ClaudeUnavailableException("Il coach non ha dato una risposta valida: riprova.");
            }
            double cost = root.path("total_cost_usd").asDouble(0);
            logUsage(task, root, cost);
            return new ClaudeAnswerDto(root.path("result").asString(), cost);
        } catch (JacksonException e) {
            throw new ClaudeUnavailableException(
                    "Non capisco la risposta del coach: il programma sul server è aggiornato?");
        }
    }
}
