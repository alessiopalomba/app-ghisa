package io.github.alessiopalomba.ghisa.security;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alessiopalomba.ghisa.config.LimitProperties;
import java.io.IOException;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class RequestSizeFilterTests {

    @Test
    void aBodyWithNoDeclaredLengthIsCutAtTheLimitWhileItIsRead() {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/x") {
            @Override
            public long getContentLengthLong() {
                return -1;
            }
        };
        request.setContent(new byte[20]);
        RequestSizeFilter filter =
                new RequestSizeFilter(new LimitProperties(1, 10, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0));

        assertThatThrownBy(() -> filter.doFilter(request, new MockHttpServletResponse(), new MockFilterChain() {
                    @Override
                    public void doFilter(jakarta.servlet.ServletRequest r, jakarta.servlet.ServletResponse s)
                            throws IOException {
                        r.getInputStream().readAllBytes();
                    }
                }))
                .isInstanceOf(IOException.class);
    }
}
