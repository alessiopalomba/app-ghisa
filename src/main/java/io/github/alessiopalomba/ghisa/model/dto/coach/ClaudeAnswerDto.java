package io.github.alessiopalomba.ghisa.model.dto.coach;

/** What Claude Code answered, and what the call would have cost on the API (notional with a subscription). */
public record ClaudeAnswerDto(String text, double costUsd) {}
