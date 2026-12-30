package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.config.HevyApiProperties;
import io.github.alessiopalomba.ghisa.model.dto.MessageDto;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** "Sincronizza ora" (ADR 0018): runs the same read-only sync as the schedule, now. JSON-only, like the other writes. */
@RestController
@RequestMapping("/api/sync")
public class SyncController {

    private final HevySyncController sync;
    private final HevyApiProperties hevyApiProperties;

    public SyncController(HevySyncController sync, HevyApiProperties hevyApiProperties) {
        this.sync = sync;
        this.hevyApiProperties = hevyApiProperties;
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<MessageDto> run() {
        if (!hevyApiProperties.hasKey()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(new MessageDto(
                            "Manca la chiave di Hevy (HEVY_API_KEY): la sincronizzazione non può partire."));
        }
        sync.synchronize();
        return ResponseEntity.ok(new MessageDto("Sincronizzazione completata."));
    }
}
