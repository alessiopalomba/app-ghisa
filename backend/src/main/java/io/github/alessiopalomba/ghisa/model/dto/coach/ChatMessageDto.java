package io.github.alessiopalomba.ghisa.model.dto.coach;

/** One message of the conversation: {@code role} is {@code user} or {@code assistant}. */
public record ChatMessageDto(String role, String content) {}
