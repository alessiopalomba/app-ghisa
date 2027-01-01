package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.model.dto.hevy.HevyResourceDto;
import io.github.alessiopalomba.ghisa.model.hevy.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.hevy.HevyResourceRaw;
import io.github.alessiopalomba.ghisa.model.hevy.HevyResourceRawId;
import io.github.alessiopalomba.ghisa.repository.hevy.HevyResourceRawRepository;
import java.time.Instant;
import org.springframework.boot.test.context.TestComponent;

/** Puts one synced Hevy resource into the database, as the owner's sync would. */
@TestComponent
public class HevyRows {

    private final HevyResourceRawRepository rows;
    private final GhisaProperties properties;

    HevyRows(HevyResourceRawRepository rows, GhisaProperties properties) {
        this.rows = rows;
        this.properties = properties;
    }

    public void storeOne(HevyResourceKind kind, HevyResourceDto item) {
        rows.save(new HevyResourceRaw(
                new HevyResourceRawId(properties.userId(), kind, item.id()),
                item.rawJson(),
                item.updatedAt(),
                Instant.now()));
    }
}
