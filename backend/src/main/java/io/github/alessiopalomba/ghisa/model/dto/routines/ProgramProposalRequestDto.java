package io.github.alessiopalomba.ghisa.model.dto.routines;

/** What the user asks for: training days per week (1-6), the goal in a few words, and anything else, in their own words. */
public record ProgramProposalRequestDto(String request, Integer daysPerWeek, String goal) {}
