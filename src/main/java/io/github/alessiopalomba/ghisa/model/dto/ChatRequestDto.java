package io.github.alessiopalomba.ghisa.model.dto;

import java.util.List;

/** The conversation so far, oldest first, ending with the user's new message. The backend keeps no history. */
public record ChatRequestDto(List<ChatMessageDto> messages) {
}
