package io.github.alessiopalomba.ghisa.model.dto.coach;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * The conversation so far, oldest first, ending with the user's new message; {@code conversationId} is the saved chat it
 * continues, null for a new one.
 */
public record ChatRequestDto(
        List<ChatMessageDto> messages, @Nullable UUID conversationId) {}
