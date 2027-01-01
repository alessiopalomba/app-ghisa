package io.github.alessiopalomba.ghisa.model.dto.plan;

import java.time.LocalDate;
import java.util.List;
import org.jspecify.annotations.Nullable;

/** A plan as the user sends it. {@code startsOn} is today when missing. */
public record PlanInputDto(
        String name, @Nullable String goal, Integer daysPerWeek, LocalDate startsOn, List<PhaseInputDto> phases) {}
