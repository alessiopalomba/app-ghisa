package io.github.alessiopalomba.ghisa.service.coach;

import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import org.springframework.stereotype.Component;

/**
 * Runs one program with an argument list (never a shell), feeds it text on standard input and reads its standard
 * output, with a time limit and a size limit. Not final so tests can replace it.
 */
@Component
public class CommandRunner {

    static final int MAX_OUTPUT_BYTES = 262_144;

    public record Result(int exitCode, String output) {}

    public Result run(List<String> command, String stdin, Path workDir, Duration timeout, Set<String> removedEnv) {
        ProcessBuilder builder =
                new ProcessBuilder(command).directory(workDir.toFile()).redirectError(ProcessBuilder.Redirect.DISCARD);
        removedEnv.forEach(builder.environment()::remove);
        Process process;
        try {
            process = builder.start();
        } catch (IOException e) {
            throw new ClaudeUnavailableException(
                    "Non riesco ad avviare il coach: il suo programma sul server è installato e nel PATH?");
        }
        CompletableFuture.runAsync(() -> feed(process, stdin));
        CompletableFuture<byte[]> output = CompletableFuture.supplyAsync(() -> readLimited(process.getInputStream()));
        try {
            if (!process.waitFor(timeout.toMillis(), TimeUnit.MILLISECONDS)) {
                process.destroyForcibly();
                throw new ClaudeUnavailableException("Il coach non ha risposto in tempo: riprova.");
            }
            return new Result(process.exitValue(), new String(output.get(5, TimeUnit.SECONDS), StandardCharsets.UTF_8));
        } catch (InterruptedException e) {
            process.destroyForcibly();
            Thread.currentThread().interrupt();
            throw new ClaudeUnavailableException("Richiesta interrotta.");
        } catch (ExecutionException e) {
            process.destroyForcibly();
            throw new ClaudeUnavailableException("La risposta del coach è troppo lunga.");
        } catch (java.util.concurrent.TimeoutException e) {
            process.destroyForcibly();
            throw new ClaudeUnavailableException("Non riesco a leggere la risposta del coach.");
        }
    }

    private static void feed(Process process, String stdin) {
        try (var out = process.getOutputStream()) {
            out.write(stdin.getBytes(StandardCharsets.UTF_8));
        } catch (IOException e) {
            // The process may end before reading everything; its exit code tells what happened.
        }
    }

    private static byte[] readLimited(InputStream in) {
        try (in) {
            byte[] data = in.readNBytes(MAX_OUTPUT_BYTES + 1);
            if (data.length > MAX_OUTPUT_BYTES) {
                throw new IllegalStateException("output too long");
            }
            return data;
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }
}
