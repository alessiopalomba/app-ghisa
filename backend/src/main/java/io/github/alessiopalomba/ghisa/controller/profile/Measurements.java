package io.github.alessiopalomba.ghisa.controller.profile;

import io.github.alessiopalomba.ghisa.controller.HevyStoredDataReader;
import io.github.alessiopalomba.ghisa.model.dto.profile.BodyMeasurementDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.HealthDayDto;
import io.github.alessiopalomba.ghisa.model.hevy.HevyResourceKind;
import io.github.alessiopalomba.ghisa.service.hevy.StoredDataService;
import io.github.alessiopalomba.ghisa.service.profile.HealthDayService;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.stereotype.Component;

/**
 * The body measurements: the ones stored from Hevy plus the weights the phone sent or typed in the app. On a day that
 * has both, the stored weight wins; so the latest weight is Ghisa's only when it is newer.
 */
@Component
public class Measurements {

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

    public List<BodyMeasurementDto> all() {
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
