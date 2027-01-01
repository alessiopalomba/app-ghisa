package io.github.alessiopalomba.ghisa.model.dto.profile;

import io.github.alessiopalomba.ghisa.model.profile.EstimateSource;
import io.github.alessiopalomba.ghisa.model.profile.InjuryKind;
import io.github.alessiopalomba.ghisa.model.profile.InjuryStatus;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * An injury as the UI sees it. {@code expectedReturnOn} is the day the estimate was set plus the estimated days;
 * {@code daysLeft} counts from today and is negative when the expected day has passed.
 */
public record InjuryDto(
        UUID id,
        String bodyArea,
        InjuryKind kind,
        @Nullable String description,
        @Nullable String currentCondition,
        InjuryStatus status,
        List<String> muscleGroups,
        LocalDate startedOn,
        @Nullable Integer estimatedRecoveryDays,
        @Nullable EstimateSource estimateSource,
        @Nullable LocalDate estimateSetOn,
        @Nullable LocalDate expectedReturnOn,
        @Nullable Integer daysLeft,
        @Nullable LocalDate resolvedOn) {}
