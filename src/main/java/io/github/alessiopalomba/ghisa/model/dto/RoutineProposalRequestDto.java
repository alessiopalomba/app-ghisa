package io.github.alessiopalomba.ghisa.model.dto;

/** What the user asks Claude for, in their own words (at most 1,000 characters). */
public record RoutineProposalRequestDto(String request) {
}
