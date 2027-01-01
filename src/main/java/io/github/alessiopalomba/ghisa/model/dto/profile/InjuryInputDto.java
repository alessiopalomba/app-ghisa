package io.github.alessiopalomba.ghisa.model.dto.profile;

import io.github.alessiopalomba.ghisa.model.profile.EstimateSource;
import io.github.alessiopalomba.ghisa.model.profile.InjuryKind;
import io.github.alessiopalomba.ghisa.model.profile.InjuryStatus;
import java.time.LocalDate;
import java.util.List;
import org.jspecify.annotations.Nullable;

/** What the user sends to create or change an injury. {@code estimateSource} is required when there is an estimate. */
public record InjuryInputDto(
        String bodyArea,
        InjuryKind kind,
        @Nullable String description,
        @Nullable String currentCondition,
        InjuryStatus status,
        List<String> muscleGroups,
        LocalDate startedOn,
        @Nullable Integer estimatedRecoveryDays,
        @Nullable EstimateSource estimateSource) {}
