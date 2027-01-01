package io.github.alessiopalomba.ghisa.model.dto.supplements;

import java.util.List;

public record SupplementExportDto(List<SupplementDto> supplements, List<SupplementIntakeDto> intakes) {}
