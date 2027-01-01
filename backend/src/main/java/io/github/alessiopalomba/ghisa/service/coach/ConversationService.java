package io.github.alessiopalomba.ghisa.service.coach;

import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.coach.ChatMessage;
import io.github.alessiopalomba.ghisa.model.coach.Conversation;
import io.github.alessiopalomba.ghisa.model.dto.coach.ChatMessageDto;
import io.github.alessiopalomba.ghisa.model.dto.coach.ConversationDto;
import io.github.alessiopalomba.ghisa.repository.coach.ChatMessageRepository;
import io.github.alessiopalomba.ghisa.repository.coach.ConversationRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import java.time.Clock;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The saved chats of the signed-in user. A turn is saved only once it has an answer. */
@Service
public class ConversationService {

    static final int TITLE_CHARS = 80;

    private final ConversationRepository conversations;
    private final ChatMessageRepository messages;
    private final CurrentUser currentUser;
    private final Clock clock;

    public ConversationService(
            ConversationRepository conversations,
            ChatMessageRepository messages,
            CurrentUser currentUser,
            Clock clock) {
        this.conversations = conversations;
        this.messages = messages;
        this.currentUser = currentUser;
        this.clock = clock;
    }

    /** Newest first. */
    @Transactional(readOnly = true)
    public List<ConversationDto> list() {
        return conversations.findByUserIdOrderByUpdatedAtDescIdAsc(currentUser.id()).stream()
                .map(c -> new ConversationDto(c.id(), c.title(), c.updatedAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ChatMessageDto> messages(UUID id) {
        find(id);
        return messages.findByConversationIdAndUserIdOrderById(id, currentUser.id()).stream()
                .map(m -> new ChatMessageDto(m.role(), m.content()))
                .toList();
    }

    /**
     * Appends a question and its answer, to a new chat when {@code id} is null or no longer exists (deleted meanwhile):
     * an answer already paid for is never lost. Returns the id of the chat written to.
     */
    @Transactional
    public UUID save(UUID id, String question, String answer) {
        UUID user = currentUser.id();
        Conversation conversation =
                id == null ? null : conversations.findByIdAndUserId(id, user).orElse(null);
        if (conversation == null) {
            conversation = conversations.saveAndFlush(
                    new Conversation(UUID.randomUUID(), user, title(question), clock.instant()));
        }
        conversation.touch(clock.instant());
        messages.save(new ChatMessage(user, conversation.id(), "user", question));
        messages.save(new ChatMessage(user, conversation.id(), "assistant", answer));
        return conversation.id();
    }

    @Transactional
    public void delete(UUID id) {
        conversations.delete(find(id));
    }

    @Transactional
    public void deleteAll() {
        conversations.deleteAll(conversations.findByUserIdOrderByUpdatedAtDescIdAsc(currentUser.id()));
    }

    private Conversation find(UUID id) {
        return conversations
                .findByIdAndUserId(id, currentUser.id())
                .orElseThrow(() -> new ResourceNotFoundException("No conversation " + id));
    }

    private static String title(String question) {
        String line = question.replaceAll("\\s+", " ").strip();
        return line.length() <= TITLE_CHARS ? line : line.substring(0, TITLE_CHARS - 1) + "…";
    }
}
