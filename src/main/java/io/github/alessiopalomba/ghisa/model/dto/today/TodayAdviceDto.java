package io.github.alessiopalomba.ghisa.model.dto.today;

import io.github.alessiopalomba.ghisa.model.today.Verdict;
import java.util.List;

/** The coach's look at today. Nothing is changed until the user applies the actions. */
public record TodayAdviceDto(String answer, Verdict verdict, List<TodayActionDto> actions, double costUsd) {}
