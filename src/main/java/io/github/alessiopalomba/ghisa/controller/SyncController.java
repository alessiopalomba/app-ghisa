package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.config.HevyApiProperties;
import io.github.alessiopalomba.ghisa.model.dto.MessageDto;
import io.github.alessiopalomba.ghisa.model.dto.SyncStatusDto;
import io.github.alessiopalomba.ghisa.service.HevySyncService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * "Importa da Hevy" and "Sincronizza ora" (ADR 0018): the read-only sync, now. JSON-only, like the other writes. The GET
 * says whether an import was ever done, which is what lets the schedule run.
 */
@RestController
@RequestMapping("/api/sync")
public class SyncController {

    private final HevySyncController sync;
    private final HevyApiProperties hevyApiProperties;

    private final HevySyncService syncService;

    public SyncController(HevySyncController sync, HevySyncService syncService, HevyApiProperties hevyApiProperties) {
        this.sync = sync;
        this.syncService = syncService;
        this.hevyApiProperties = hevyApiProperties;
    }

    @GetMapping
    public SyncStatusDto status() {
        return new SyncStatusDto(syncService.lastSyncStart().isPresent());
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
