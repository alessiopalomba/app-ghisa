package io.github.alessiopalomba.ghisa.repository.coach;

import io.github.alessiopalomba.ghisa.model.coach.Conversation;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** Database access to the saved chats. */
public interface ConversationRepository extends JpaRepository<Conversation, UUID> {

    List<Conversation> findByUserIdOrderByUpdatedAtDescIdAsc(UUID userId);

    Optional<Conversation> findByIdAndUserId(UUID id, UUID userId);
}
