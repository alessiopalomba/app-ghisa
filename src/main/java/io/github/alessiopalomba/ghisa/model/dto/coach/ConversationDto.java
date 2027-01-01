package io.github.alessiopalomba.ghisa.model.dto.coach;

import java.time.Instant;
import java.util.UUID;

/** A saved chat as listed: the title is the start of its first question. */
public record ConversationDto(UUID id, String title, Instant updatedAt) {}
