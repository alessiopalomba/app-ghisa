package io.github.alessiopalomba.ghisa.model.week;

import io.github.alessiopalomba.ghisa.model.dto.week.SessionChoiceDto;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.LocalTime;

/** What the user said about a session on a day (table {@code session_choice}, ADR 0033). */
@Entity
@Table(name = "session_choice")
public class SessionChoice {

    @EmbeddedId
    private SessionChoiceId id;

    private boolean skipped;
    private Boolean recover;
    private LocalDate recoverOn;

    private LocalDate movedTo;
    private LocalTime movedTime;
    private String movedRoutine;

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

    /**
     * {@code day} and {@code time} {@code null}: back where the program has it. {@code routine} is the one the session
     * had before its first move.
     */
    public void moveTo(LocalDate day, LocalTime time, String routine) {
        movedRoutine = day == null ? null : movedRoutine == null ? routine : movedRoutine;
        movedTo = day;
        movedTime = time;
    }

    /** Takes back the skip and the answer about making it up; a move stays. */
    public void takeBack() {
        skipped = false;
        recover = null;
        recoverOn = null;
    }

    public SessionChoiceDto toDto() {
        return new SessionChoiceDto(
                id.sessionId(), id.date(), skipped, recover, recoverOn, movedTo, movedTime, movedRoutine);
    }
}
