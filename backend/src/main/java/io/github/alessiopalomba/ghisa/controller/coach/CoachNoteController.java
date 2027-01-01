package io.github.alessiopalomba.ghisa.controller.coach;

import io.github.alessiopalomba.ghisa.model.dto.coach.CoachNoteDto;
import io.github.alessiopalomba.ghisa.service.coach.CoachNoteService;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** What the coach remembers (ADR 0026). A note is created only by this call, which the user makes: never by Claude. */
@RestController
@RequestMapping("/api/coach-notes")
public class CoachNoteController {

    private final CoachNoteService service;

    public CoachNoteController(CoachNoteService service) {
        this.service = service;
    }

    @GetMapping
    public List<CoachNoteDto> list() {
        return service.list();
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public CoachNoteDto add(@RequestBody CoachNoteDto note) {
        return service.add(note.text());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        service.delete(id);
    }
}
