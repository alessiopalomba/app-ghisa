package io.github.alessiopalomba.ghisa.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import io.github.alessiopalomba.ghisa.config.HevyApiProperties;
import io.github.alessiopalomba.ghisa.service.hevy.HevySyncService;
import java.net.URI;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class SyncControllerTests {

    private final HevySyncController sync = mock(HevySyncController.class);

    private final HevySyncService syncService = mock(HevySyncService.class);

    private SyncController controller(String key) {
        return new SyncController(sync, syncService, new HevyApiProperties(URI.create("https://hevy.test"), key, 3));
    }

    @Test
    void runsTheSameSyncAsTheScheduleAndSaysSo() {
        var response = controller("00000000-0000-0000-0000-000000000000").run();

        verify(sync).synchronize();
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody().message()).isEqualTo("Sincronizzazione completata.");
    }

    @Test
    void saysWhetherAnImportWasEverDone() {
        when(syncService.lastSyncStart()).thenReturn(Optional.empty(), Optional.of(Instant.EPOCH));

        assertThat(controller("").status().imported()).isFalse();
        assertThat(controller("").status().imported()).isTrue();
    }

    @Test
    void withoutAKeyItDoesNotStartAndTellsTheUserWhy() {
        for (String key : new String[] {"", "   ", null}) {
            var response = controller(key).run();

            assertThat(response.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
            assertThat(response.getBody().message()).isEqualTo("Manca la chiave di Hevy: non posso importare.");
        }
        verify(sync, never()).synchronize();
    }
}
