package io.github.alessiopalomba.ghisa.controller.coach;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alessiopalomba.ghisa.config.ClaudeProperties;
import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import io.github.alessiopalomba.ghisa.model.coach.ClaudeTask;
import io.github.alessiopalomba.ghisa.model.dto.coach.ClaudeAnswerDto;
import io.github.alessiopalomba.ghisa.service.coach.CommandRunner;
import java.math.BigDecimal;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

@ExtendWith(OutputCaptureExtension.class)
class ClaudeCodeApiControllerTests {

    @TempDir
    Path work;

    /** Records what it was asked and answers with what the test says. */
    private static final class FakeRunner extends CommandRunner {
        List<String> command;
        String stdin;
        Path workDir;
        Duration timeout;
        Set<String> removedEnv;
        Supplier<Result> answer = () -> new Result(0, "{\"result\": \"ok\", \"total_cost_usd\": 0.25}");

        @Override
        public Result run(List<String> command, String stdin, Path workDir, Duration timeout, Set<String> removedEnv) {
            this.command = command;
            this.stdin = stdin;
            this.workDir = workDir;
            this.timeout = timeout;
            this.removedEnv = removedEnv;
            return answer.get();
        }
    }

    private final FakeRunner runner = new FakeRunner();

    private ClaudeCodeApiController controller() {
        return new ClaudeCodeApiController(
                new ClaudeProperties(
                        "claude",
                        Duration.ofSeconds(90),
                        new BigDecimal("0.50"),
                        work.resolve("w").toString()),
                runner);
    }

    @Test
    void runsClaudeWithNoToolsNoSessionAndTheSystemPrompt() {
        ClaudeAnswerDto answer = controller().ask(ClaudeTask.CHAT, "SYSTEM", "the question");

        assertThat(answer).isEqualTo(new ClaudeAnswerDto("ok", 0.25));
        assertThat(runner.command)
                .containsExactly(
                        "claude",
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
                        "sonnet",
                        "--effort",
                        "low",
                        "--max-budget-usd",
                        "0.50",
                        "--system-prompt",
                        "SYSTEM");
        assertThat(runner.stdin)
                .as("the question travels on standard input, not in the arguments")
                .isEqualTo("the question");
        assertThat(runner.command).doesNotContain("the question");
        assertThat(runner.timeout).isEqualTo(Duration.ofSeconds(90));
        assertThat(runner.removedEnv)
                .containsExactlyInAnyOrder(
                        "HEVY_API_KEY",
                        "GHISA_DB_PASSWORD",
                        "SPRING_DATASOURCE_PASSWORD",
                        "GOOGLE_CLIENT_SECRET",
                        "SONAR_TOKEN");
    }

    @Test
    void eachKindOfRequestGetsItsModelAndEffort() {
        controller().ask(ClaudeTask.YEAR_PLAN, "s", "p");
        assertThat(runner.command).containsSequence("--model", "opus", "--effort", "medium");

        controller().ask(ClaudeTask.INJURY_ADVICE, "s", "p");
        assertThat(runner.command).containsSequence("--model", "sonnet", "--effort", "high");
    }

    @Test
    void startsInAnEmptyFolderItCreates() {
        controller().ask(ClaudeTask.CHAT, "s", "p");

        assertThat(runner.workDir).isEqualTo(work.resolve("w")).isDirectory();
    }

    @Test
    void aBlankWorkDirMeansAFolderInTheUsersHome() {
        new ClaudeCodeApiController(new ClaudeProperties("claude", Duration.ofSeconds(5), BigDecimal.ONE, ""), runner)
                .ask(ClaudeTask.CHAT, "s", "p");

        assertThat(runner.workDir)
                .isEqualTo(Path.of(System.getProperty("user.home"), ".ghisa", "claude-work"))
                .isDirectory();
    }

    @Test
    void logsTheNumbersOfEachRequestButNoText(CapturedOutput output) {
        runner.answer = () -> new CommandRunner.Result(
                0,
                "{\"result\": \"private answer\", \"total_cost_usd\": 0.5,"
                        + " \"duration_ms\": 900, \"usage\": {\"input_tokens\": 11, \"cache_read_input_tokens\": 22,"
                        + " \"cache_creation_input_tokens\": 33, \"output_tokens\": 44}}");

        controller().ask(ClaudeTask.ROUTINE, "s", "private question");

        assertThat(output)
                .contains("Claude ROUTINE model=sonnet in=11 cacheRead=22 cacheWrite=33 out=44 costUsd=0.5 ms=900")
                .doesNotContain("private");
    }

    @Test
    void aMissingCostCountsAsZero() {
        runner.answer = () -> new CommandRunner.Result(0, "{\"result\": \"hi\"}");

        assertThat(controller().ask(ClaudeTask.CHAT, "s", "p")).isEqualTo(new ClaudeAnswerDto("hi", 0));
    }

    @Test
    void refusesAnErrorAnswerAnAnswerWithoutTextAndTextThatIsNotJson() {
        runner.answer = () -> new CommandRunner.Result(0, "{\"is_error\": true, \"result\": \"boom\"}");
        assertThatThrownBy(() -> controller().ask(ClaudeTask.CHAT, "s", "p"))
                .isInstanceOf(ClaudeUnavailableException.class)
                .hasMessageContaining("risposta valida");
        runner.answer = () -> new CommandRunner.Result(0, "{\"total_cost_usd\": 1}");
        assertThatThrownBy(() -> controller().ask(ClaudeTask.CHAT, "s", "p"))
                .isInstanceOf(ClaudeUnavailableException.class);
        runner.answer = () -> new CommandRunner.Result(0, "not json");
        assertThatThrownBy(() -> controller().ask(ClaudeTask.CHAT, "s", "p"))
                .isInstanceOf(ClaudeUnavailableException.class)
                .hasMessageContaining("Non capisco");
    }

    @Test
    void aFailingExitCodeIsReportedWithoutLeakingTheOutput() {
        runner.answer = () -> new CommandRunner.Result(1, "secret stuff");

        assertThatThrownBy(() -> controller().ask(ClaudeTask.CHAT, "s", "p"))
                .isInstanceOf(ClaudeUnavailableException.class)
                .hasMessageContaining("codice 1")
                .hasMessageNotContaining("secret");
    }

    @Test
    void onlyOneCallRunsAtATimeAndTheNextOneWorksAfterwards() throws Exception {
        CountDownLatch inside = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        runner.answer = () -> {
            inside.countDown();
            try {
                release.await(30, TimeUnit.SECONDS);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            return new CommandRunner.Result(0, "{\"result\": \"first\"}");
        };
        ClaudeCodeApiController controller = controller();
        CompletableFuture<ClaudeAnswerDto> first =
                CompletableFuture.supplyAsync(() -> controller.ask(ClaudeTask.CHAT, "s", "p"));
        assertThat(inside.await(30, TimeUnit.SECONDS)).isTrue();

        assertThatThrownBy(() -> controller.ask(ClaudeTask.CHAT, "s", "p"))
                .isInstanceOf(ClaudeUnavailableException.class)
                .hasMessageContaining("già rispondendo");
        release.countDown();
        assertThat(first.get(30, TimeUnit.SECONDS).text()).isEqualTo("first");
        runner.answer = () -> new CommandRunner.Result(7, "");
        assertThatThrownBy(() -> controller.ask(ClaudeTask.CHAT, "s", "p")).hasMessageContaining("codice 7");
        runner.answer = () -> new CommandRunner.Result(0, "{\"result\": \"again\"}");
        assertThat(controller.ask(ClaudeTask.CHAT, "s", "p").text())
                .as("released even after a failure")
                .isEqualTo("again");
    }
}
