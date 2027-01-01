package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.model.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.dto.BodyMeasurementDto;
import io.github.alessiopalomba.ghisa.model.dto.HealthDayDto;
import io.github.alessiopalomba.ghisa.service.HealthDayService;
import io.github.alessiopalomba.ghisa.service.StoredDataService;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.stereotype.Component;

/**
 * The body measurements: the ones stored from Hevy plus the weights the phone sent. On a day that has both, the stored
 * weight wins; so the latest weight is the phone's only when it is newer.
 */
@Component
class Measurements {

    private static final String WEIGHT = "weight_kg";

    private final StoredDataService storedData;
    private final HevyStoredDataReader reader;
    private final HealthDayService health;

    Measurements(StoredDataService storedData, HevyStoredDataReader reader, HealthDayService health) {
        this.storedData = storedData;
        this.reader = reader;
        this.health = health;
    }

    /** Only what was stored from Hevy. */
    List<BodyMeasurementDto> stored() {
        return reader.bodyMeasurements(storedData.resourceJson(HevyResourceKind.BODY_MEASUREMENT));
    }

    List<BodyMeasurementDto> all() {
        return merge(stored(), health.weights());
    }

    static List<BodyMeasurementDto> merge(List<BodyMeasurementDto> stored, List<HealthDayDto> phone) {
        if (phone.isEmpty()) {
            return stored;
        }
        Map<LocalDate, Map<String, Double>> byDay = new TreeMap<>();
        stored.forEach(
                m -> byDay.computeIfAbsent(m.date(), d -> new HashMap<>()).putAll(m.values()));
        phone.forEach(d -> byDay.computeIfAbsent(d.date(), x -> new HashMap<>()).putIfAbsent(WEIGHT, d.weightKg()));
        return byDay.entrySet().stream()
                .map(e -> new BodyMeasurementDto(e.getKey(), e.getValue()))
                .toList();
    }
}
