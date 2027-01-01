package io.github.alessiopalomba.ghisa.model.dto.supplements;

import java.time.LocalDate;
import java.util.UUID;

public record SupplementIntakeDto(UUID supplementId, LocalDate date) {}
