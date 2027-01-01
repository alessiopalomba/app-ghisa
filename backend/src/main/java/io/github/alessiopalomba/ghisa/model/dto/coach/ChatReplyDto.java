package io.github.alessiopalomba.ghisa.model.dto.coach;

import java.util.UUID;
import org.jspecify.annotations.Nullable;

public record ChatReplyDto(
        String reply,
        double costUsd,
        @Nullable String proposedNote,
        @Nullable UUID conversationId) {}
