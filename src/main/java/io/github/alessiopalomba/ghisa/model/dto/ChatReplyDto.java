package io.github.alessiopalomba.ghisa.model.dto;

import java.util.UUID;

public record ChatReplyDto(String reply, double costUsd, String proposedNote, UUID conversationId) {
}
