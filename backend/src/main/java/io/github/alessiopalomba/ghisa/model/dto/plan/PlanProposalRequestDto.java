package io.github.alessiopalomba.ghisa.model.dto.plan;

/** What the user asks for: days per week (1-6), months the plan should cover (1-12), the goal and anything else. */
public record PlanProposalRequestDto(Integer daysPerWeek, Integer months, String goal, String request) {}
