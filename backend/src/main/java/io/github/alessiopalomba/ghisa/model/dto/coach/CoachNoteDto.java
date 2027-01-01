package io.github.alessiopalomba.ghisa.model.dto.coach;

import java.time.Instant;
import java.util.UUID;

/** A saved note of the coach. To save one only the text is sent. */
public record CoachNoteDto(UUID id, String text, Instant createdAt) {}
