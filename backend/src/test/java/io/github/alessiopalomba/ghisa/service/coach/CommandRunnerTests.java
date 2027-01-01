package io.github.alessiopalomba.ghisa.service.coach;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** The real process runner, on tiny Java programs started in source-file mode: nothing is mocked. */
class CommandRunnerTests {

    private static final String JAVA =
            Path.of(System.getProperty("java.home"), "bin", "java").toString();
    private static final Duration LONG = Duration.ofSeconds(60);

    @TempDir
    static Path dir;

    private final CommandRunner runner = new CommandRunner();

    @BeforeAll
    static void programs() throws IOException {
        write(
                "Echo",
                "System.out.write(new String(System.in.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8).toUpperCase().getBytes(java.nio.charset.StandardCharsets.UTF_8)); System.out.flush();");
        write("Fail", "System.out.print(\"partial\"); System.exit(3);");
        write("Sleepy", "Thread.sleep(60000);");
        write("Big", "System.out.print(\"x\".repeat(300000));");
        write(
                "Env",
                "System.out.print(String.valueOf(System.getenv(\"PATH\")) + \"|\" + String.valueOf(System.getenv(\"Path\")));");
        write("Args", "System.out.print(String.join(\"|\", args));");
    }

    private static void write(String name, String body) throws IOException {
        Files.writeString(
                dir.resolve(name + ".java"),
                "public class " + name + " { public static void main(String[] args) throws Exception { " + body
                        + " } }");
    }

    private CommandRunner.Result run(
            String program, String stdin, Duration timeout, Set<String> removedEnv, String... args) {
        List<String> command = new java.util.ArrayList<>(List.of(JAVA, program + ".java"));
        command.addAll(List.of(args));
        return runner.run(command, stdin, dir, timeout, removedEnv);
    }

    @Test
    void feedsStandardInputAndReturnsStandardOutputAsUtf8() {
        CommandRunner.Result result = run("Echo", "ciao è già così", LONG, Set.of());

        assertThat(result.exitCode()).isZero();
        assertThat(result.output()).isEqualTo("CIAO È GIÀ COSÌ");
    }

    @Test
    void aLargeInputThatTheProgramReadsFullyDoesNotBlock() {
        String input = "a".repeat(200_000);

        assertThat(run("Echo", input, LONG, Set.of()).output()).hasSize(200_000);
    }

    @Test
    void reportsTheExitCodeOfAProgramThatFails() {
        CommandRunner.Result result = run("Fail", "", LONG, Set.of());

        assertThat(result.exitCode()).isEqualTo(3);
        assertThat(result.output()).isEqualTo("partial");
    }

    @Test
    void killsAProgramThatTakesTooLong() {
        long start = System.nanoTime();

        assertThatThrownBy(() -> run("Sleepy", "", Duration.ofSeconds(3), Set.of()))
                .isInstanceOf(ClaudeUnavailableException.class)
                .hasMessageContaining("in tempo");
        assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofSeconds(50));
    }

    @Test
    void refusesAnAnswerLongerThanTheLimit() {
        assertThatThrownBy(() -> run("Big", "", LONG, Set.of()))
                .isInstanceOf(ClaudeUnavailableException.class)
                .hasMessageContaining("troppo lunga");
    }

    @Test
    void saysSoWhenTheProgramIsNotThere() {
        assertThatThrownBy(() -> runner.run(List.of("no-such-program-ghisa"), "", dir, LONG, Set.of()))
                .isInstanceOf(ClaudeUnavailableException.class)
                .hasMessage("Il coach non è disponibile sul server.");
    }

    @Test
    void removesTheNamedVariablesFromTheEnvironmentOfTheProgram() {
        assertThat(run("Env", "", LONG, Set.of()).output())
                .as("without removal PATH is there")
                .doesNotContain("null|null");
        assertThat(run("Env", "", LONG, Set.of("PATH", "Path")).output()).isEqualTo("null|null");
    }

    @Test
    void passesEveryArgumentIntact_includingEmptyOnesAndSpaces() {
        assertThat(run("Args", "", LONG, Set.of(), "--tools", "", "two words", "it's")
                        .output())
                .isEqualTo("--tools||two words|it's");
    }
}
