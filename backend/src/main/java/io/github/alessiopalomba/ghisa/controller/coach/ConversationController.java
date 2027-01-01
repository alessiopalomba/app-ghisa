package io.github.alessiopalomba.ghisa.controller.coach;

import io.github.alessiopalomba.ghisa.model.dto.coach.ChatMessageDto;
import io.github.alessiopalomba.ghisa.model.dto.coach.ConversationDto;
import io.github.alessiopalomba.ghisa.service.coach.ConversationService;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The saved chats (ADR 0026): list, reopen, delete. They are written by the chat itself. */
@RestController
@RequestMapping("/api/conversations")
public class ConversationController {

    private final ConversationService service;

    public ConversationController(ConversationService service) {
        this.service = service;
    }

    @GetMapping
    public List<ConversationDto> list() {
        return service.list();
    }

    @GetMapping("/{id}")
    public List<ChatMessageDto> messages(@PathVariable UUID id) {
        return service.messages(id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        service.delete(id);
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAll() {
        service.deleteAll();
    }
}
