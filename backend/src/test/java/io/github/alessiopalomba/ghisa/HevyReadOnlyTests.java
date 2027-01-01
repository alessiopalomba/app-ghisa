package io.github.alessiopalomba.ghisa;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

/**
 * Ghisa never writes to Hevy (ADR 0036). Checked on the source text, like {@link LayerDependencyTests}: only these
 * classes may hold an HTTP client, and none of them may send anything but a GET.
 */
class HevyReadOnlyTests {

    private static final Path MAIN_SOURCES = Path.of("src/main/java/io/github/alessiopalomba/ghisa");
    private static final Pattern HTTP_CLIENT =
            Pattern.compile("\\b(RestClient|RestTemplate|WebClient|HttpClient|HttpURLConnection|HttpExchange)\\b");
    private static final Pattern NOT_A_GET =
            Pattern.compile("\\.(post|put|patch|delete|method)\\s*\\(|HttpMethod\\.|::(post|put|patch|delete)\\b");

    @Test
    void onlyTheHevyClassesHaveAnHttpClient() {
        assertThat(sourcesMatching(HTTP_CLIENT))
                .containsExactlyInAnyOrder(
                        "config/HevyApiConfiguration.java",
                        "controller/HevyApiController.java",
                        "controller/hevy/HevyHttpClient.java");
    }

    @Test
    void theHevyClientOnlySendsGets() {
        assertThat(sourcesMatching(HTTP_CLIENT).stream()
                        .filter(file -> NOT_A_GET
                                .matcher(read(MAIN_SOURCES.resolve(file)))
                                .find()))
                .isEmpty();
    }

    private static List<String> sourcesMatching(Pattern pattern) {
        try (Stream<Path> files = Files.walk(MAIN_SOURCES)) {
            return files.filter(file -> file.toString().endsWith(".java"))
                    .filter(file -> pattern.matcher(read(file)).find())
                    .map(file -> MAIN_SOURCES.relativize(file).toString().replace('\\', '/'))
                    .toList();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static String read(Path file) {
        try {
            return Files.readString(file);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
