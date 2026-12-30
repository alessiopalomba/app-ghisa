package io.github.alessiopalomba.ghisa.model;

import io.github.alessiopalomba.ghisa.model.dto.SessionChoiceDto;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.LocalDate;

/** What the user said about a session on a day (table {@code session_choice}, ADR 0033). */
@Entity
@Table(name = "session_choice")
public class SessionChoice {

    @EmbeddedId
    private SessionChoiceId id;

    private boolean skipped;
    private Boolean recover;
    private LocalDate recoverOn;

    /** For JPA only. */
    protected SessionChoice() {}

    public SessionChoice(SessionChoiceId id) {
        this.id = id;
    }

    public void skip() {
        skipped = true;
    }

    /** {@code day} {@code null}: it will not be made up, the others move on. */
    public void recoverOn(LocalDate day) {
        recover = day != null;
        recoverOn = day;
    }

    public SessionChoiceDto toDto() {
        return new SessionChoiceDto(id.sessionId(), id.date(), skipped, recover, recoverOn);
    }
}
