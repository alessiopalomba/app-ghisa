package io.github.alessiopalomba.ghisa.model.dto;

import java.time.LocalDate;
import java.util.List;

/** A plan as the user sends it. {@code startsOn} is today when missing. */
public record PlanInputDto(
        String name, String goal, Integer daysPerWeek, LocalDate startsOn, List<PhaseInputDto> phases) {}
