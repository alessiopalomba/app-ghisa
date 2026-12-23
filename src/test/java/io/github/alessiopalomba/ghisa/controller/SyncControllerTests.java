package io.github.alessiopalomba.ghisa.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import io.github.alessiopalomba.ghisa.config.HevyApiProperties;
import java.net.URI;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class SyncControllerTests {

    private final HevySyncController sync = mock(HevySyncController.class);

    private SyncController controller(String key) {
        return new SyncController(sync, new HevyApiProperties(URI.create("https://hevy.test"), key, 3));
    }

    @Test
    void runsTheSameSyncAsTheScheduleAndSaysSo() {
        var response = controller("00000000-0000-0000-0000-000000000000").run();

        verify(sync).synchronize();
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody().message()).isEqualTo("Sincronizzazione completata.");
    }

    @Test
    void withoutAKeyItDoesNotStartAndTellsTheUserWhy() {
        for (String key : new String[] {"", "   ", null}) {
            var response = controller(key).run();

            assertThat(response.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
            assertThat(response.getBody().message()).contains("HEVY_API_KEY");
        }
        verify(sync, never()).synchronize();
    }
}
