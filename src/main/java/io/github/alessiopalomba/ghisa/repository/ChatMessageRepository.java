package io.github.alessiopalomba.ghisa.repository;

import io.github.alessiopalomba.ghisa.model.ChatMessage;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** Database access to the messages of the saved chats; deleting a chat deletes them (the database does it). */
public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    List<ChatMessage> findByConversationIdAndUserIdOrderById(UUID conversationId, UUID userId);
}
