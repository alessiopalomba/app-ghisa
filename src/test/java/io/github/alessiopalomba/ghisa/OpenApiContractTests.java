package io.github.alessiopalomba.ghisa;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.SerializationFeature;
import tools.jackson.databind.json.JsonMapper;

/**
 * {@code openapi.json} is the contract the web types are generated from: it must match the code. After changing the API
 * run {@code mvn test -Dtest=OpenApiContractTests -Dopenapi.update=true} and commit the file.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class OpenApiContractTests {

    private static final Path CONTRACT = Path.of("openapi.json");

    @Autowired
    private MockMvc mvc;

    @Test
    void contractMatchesTheCode() throws Exception {
        String body = mvc.perform(get("/v3/api-docs").header(HttpHeaders.HOST, "localhost"))
                .andReturn()
                .getResponse()
                .getContentAsString(StandardCharsets.UTF_8);
        JsonMapper mapper = JsonMapper.builder()
                .enable(SerializationFeature.INDENT_OUTPUT, SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS)
                .build();
        Map<?, ?> document = mapper.readValue(body, Map.class);
        document.remove("servers"); // depends on who asks
        String actual = mapper.writeValueAsString(document).replace("\r\n", "\n") + "\n";

        if (Boolean.getBoolean("openapi.update")) {
            Files.writeString(CONTRACT, actual);
        }

        assertThat(Files.readString(CONTRACT)).isEqualTo(actual);
    }
}
