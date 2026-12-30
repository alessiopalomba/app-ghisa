package io.github.alessiopalomba.ghisa.model.dto;

import io.github.alessiopalomba.ghisa.model.EstimateSource;
import io.github.alessiopalomba.ghisa.model.InjuryKind;
import io.github.alessiopalomba.ghisa.model.InjuryStatus;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * An injury as the UI sees it. {@code expectedReturnOn} is the day the estimate was set plus the estimated days;
 * {@code daysLeft} counts from today and is negative when the expected day has passed.
 */
public record InjuryDto(
        UUID id,
        String bodyArea,
        InjuryKind kind,
        String description,
        String currentCondition,
        InjuryStatus status,
        List<String> muscleGroups,
        LocalDate startedOn,
        Integer estimatedRecoveryDays,
        EstimateSource estimateSource,
        LocalDate estimateSetOn,
        LocalDate expectedReturnOn,
        Integer daysLeft,
        LocalDate resolvedOn) {}
