package io.github.alessiopalomba.ghisa.model.dto.supplements;

import io.github.alessiopalomba.ghisa.model.dto.coach.ClaimDto;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * An entry of the catalog. {@code measures} says what the dose amount counts; {@code maxDaily} is null when no upper
 * bound was verified.
 */
public record SupplementInfoDto(
        String key,
        String name,
        String measures,
        ClaimDto usualDose,
        @Nullable SupplementLimitDto maxDaily,
        List<ClaimDto> evidence,
        List<ClaimDto> cautions) {}
