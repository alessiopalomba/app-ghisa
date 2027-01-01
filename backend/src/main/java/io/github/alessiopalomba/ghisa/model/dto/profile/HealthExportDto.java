package io.github.alessiopalomba.ghisa.model.dto.profile;

import java.util.List;

/** What Ghisa has that Apple Health may not, oldest first. */
public record HealthExportDto(List<HealthWorkoutDto> workouts, List<HealthDayDto> weights) {}
