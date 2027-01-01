package io.github.alessiopalomba.ghisa.model.dto.profile;

import java.time.LocalDate;
import java.util.Map;
import java.util.Objects;

/** The body measurements taken on one day; {@code values} maps Hevy's field name (weight_kg, waist...) to the number. */
public record BodyMeasurementDto(LocalDate date, Map<String, Double> values) {

    public BodyMeasurementDto {
        Objects.requireNonNull(date, "date");
        values = Map.copyOf(values);
    }
}
