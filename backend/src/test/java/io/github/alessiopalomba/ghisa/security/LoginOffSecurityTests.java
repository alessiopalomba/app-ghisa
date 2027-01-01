package io.github.alessiopalomba.ghisa.security;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

/** Development without a login: open from this machine only, closed behind a proxy (ADR 0021). */
@SpringBootTest(properties = "ghisa.security.login=false")
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class LoginOffSecurityTests {

    @Autowired
    private MockMvc mvc;

    @Test
    void aDirectRequestFromThisMachineWorksAndSaysThereIsNoLogin() throws Exception {
        mvc.perform(get("/api/me").header("Host", "localhost").with(r -> {
                    r.setRemoteAddr("127.0.0.1");
                    return r;
                }))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.login").value(false));
    }

    @Test
    void aRequestThroughAProxyIsRefused() throws Exception {
        mvc.perform(get("/api/me")
                        .header("Host", "localhost")
                        .header("X-Forwarded-For", "100.64.0.1")
                        .with(r -> {
                            r.setRemoteAddr("127.0.0.1");
                            return r;
                        }))
                .andExpect(status().isForbidden());
    }

    @Test
    void aWriteWithoutTheAntiForgeryTokenIsRefusedEvenWithNoLogin() throws Exception {
        mvc.perform(post("/api/sync").header("Host", "localhost")).andExpect(status().isForbidden());
    }

    @Test
    void theAccessKeyIsNeededAndAProxyStillStopsIt() throws Exception {
        mvc.perform(get("/api/health-sync").header("Host", "localhost")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/health-sync").header("Host", "localhost").header("X-Forwarded-For", "100.64.0.1"))
                .andExpect(status().isForbidden());
    }
}
