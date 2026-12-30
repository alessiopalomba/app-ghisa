package io.github.alessiopalomba.ghisa.model.dto;

import java.util.List;

/**
 * An entry of the catalog. {@code measures} says what the dose amount counts; {@code maxDaily} is null when no upper
 * bound was verified.
 */
public record SupplementInfoDto(
        String key,
        String name,
        String measures,
        ClaimDto usualDose,
        SupplementLimitDto maxDaily,
        List<ClaimDto> evidence,
        List<ClaimDto> cautions) {}
