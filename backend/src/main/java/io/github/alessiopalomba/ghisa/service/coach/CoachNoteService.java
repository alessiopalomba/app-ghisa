package io.github.alessiopalomba.ghisa.service.coach;

import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.coach.CoachNote;
import io.github.alessiopalomba.ghisa.model.dto.coach.CoachNoteDto;
import io.github.alessiopalomba.ghisa.repository.coach.CoachNoteRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import java.time.Clock;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The notes of the signed-in user, oldest first. They are few and short because every request pays for them. */
@Service
public class CoachNoteService {

    static final int MAX_NOTES = 30;
    public static final int MAX_CHARS = 200;

    private final CoachNoteRepository notes;
    private final CurrentUser currentUser;
    private final Clock clock;

    public CoachNoteService(CoachNoteRepository notes, CurrentUser currentUser, Clock clock) {
        this.notes = notes;
        this.currentUser = currentUser;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<CoachNoteDto> list() {
        return notes.findByUserIdOrderByCreatedAtAscIdAsc(currentUser.id()).stream()
                .map(CoachNoteService::toDto)
                .toList();
    }

    @Transactional
    public CoachNoteDto add(String text) {
        String note = text == null ? "" : text.replaceAll("\\s+", " ").strip();
        if (note.isEmpty() || note.length() > MAX_CHARS) {
            throw new InvalidRequestException("Una nota va da 1 a " + MAX_CHARS + " caratteri");
        }
        List<CoachNote> saved = notes.findByUserIdOrderByCreatedAtAscIdAsc(currentUser.id());
        if (saved.size() >= MAX_NOTES) {
            throw new InvalidRequestException("Hai già " + MAX_NOTES + " note: cancellane una prima di aggiungerne");
        }
        return toDto(notes.save(new CoachNote(UUID.randomUUID(), currentUser.id(), note, clock.instant())));
    }

    @Transactional
    public void delete(UUID id) {
        notes.delete(notes.findByIdAndUserId(id, currentUser.id())
                .orElseThrow(() -> new ResourceNotFoundException("No note " + id)));
    }

    private static CoachNoteDto toDto(CoachNote note) {
        return new CoachNoteDto(note.id(), note.text(), note.createdAt());
    }
}
