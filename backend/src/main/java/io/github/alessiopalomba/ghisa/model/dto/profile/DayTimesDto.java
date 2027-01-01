package io.github.alessiopalomba.ghisa.model.dto.profile;

import io.github.alessiopalomba.ghisa.model.dto.nutrition.MealTimeDto;
import java.time.LocalTime;
import java.util.List;
import org.jspecify.annotations.Nullable;

/** When the user wakes up (if said) and eats, meals in order of time. */
public record DayTimesDto(@Nullable LocalTime wakeTime, List<MealTimeDto> meals) {}
