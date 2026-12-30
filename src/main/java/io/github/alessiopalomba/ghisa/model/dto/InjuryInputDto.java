package io.github.alessiopalomba.ghisa.model.dto;

import io.github.alessiopalomba.ghisa.model.EstimateSource;
import io.github.alessiopalomba.ghisa.model.InjuryKind;
import io.github.alessiopalomba.ghisa.model.InjuryStatus;
import java.time.LocalDate;
import java.util.List;

/** What the user sends to create or change an injury. {@code estimateSource} is required when there is an estimate. */
public record InjuryInputDto(
        String bodyArea,
        InjuryKind kind,
        String description,
        String currentCondition,
        InjuryStatus status,
        List<String> muscleGroups,
        LocalDate startedOn,
        Integer estimatedRecoveryDays,
        EstimateSource estimateSource) {}
