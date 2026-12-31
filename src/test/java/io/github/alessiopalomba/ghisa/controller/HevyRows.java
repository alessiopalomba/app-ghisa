package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.model.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.HevyResourceRaw;
import io.github.alessiopalomba.ghisa.model.HevyResourceRawId;
import io.github.alessiopalomba.ghisa.model.dto.HevyResourceDto;
import io.github.alessiopalomba.ghisa.repository.HevyResourceRawRepository;
import java.time.Instant;
import org.springframework.boot.test.context.TestComponent;

/** Puts one synced Hevy resource into the database, as the owner's sync would. */
@TestComponent
class HevyRows {

    private final HevyResourceRawRepository rows;
    private final GhisaProperties properties;

    HevyRows(HevyResourceRawRepository rows, GhisaProperties properties) {
        this.rows = rows;
        this.properties = properties;
    }

    void storeOne(HevyResourceKind kind, HevyResourceDto item) {
        rows.save(new HevyResourceRaw(
                new HevyResourceRawId(properties.userId(), kind, item.id()),
                item.rawJson(),
                item.updatedAt(),
                Instant.now()));
    }
}
