package io.github.alessiopalomba.ghisa.model.week;

import io.github.alessiopalomba.ghisa.model.dto.week.SessionDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionVersionDto;
import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Map;

/** One version of a session of the weekly program (table {@code weekly_session}, ADR 0033). */
@Entity
@Table(name = "weekly_session")
public class PlannedSession {

    @EmbeddedId
    private PlannedSessionId id;

    private LocalDate validUntil;
    private Integer weekday;

    @Column(name = "start_time")
    private LocalTime time;

    @Enumerated(EnumType.STRING)
    private SessionKind kind;

    private String routineId;

    @Enumerated(EnumType.STRING)
    private RunKind runKind;

    private Integer durationSeconds;
    private Double distanceMeters;
    private String notes;

    /** For JPA only. */
    protected PlannedSession() {}

    public PlannedSession(PlannedSessionId id) {
        this.id = id;
    }

    public PlannedSessionId id() {
        return id;
    }

    /** {@code null} while it is in force. */
    public LocalDate validUntil() {
        return validUntil;
    }

    public void closeOn(LocalDate day) {
        validUntil = day;
    }

    public void apply(SessionDto session) {
        validUntil = null;
        weekday = session.weekday();
        time = session.time();
        kind = session.kind();
        routineId = session.routineId();
        runKind = session.runKind();
        durationSeconds = session.durationSeconds();
        distanceMeters = session.distanceMeters();
        notes = session.notes();
    }

    /** The same routine under its new id, in this version too: it does not change what was planned. */
    public void relink(Map<String, String> replacements) {
        if (routineId != null) {
            routineId = replacements.getOrDefault(routineId, routineId);
        }
    }

    /** {@code null} for what is not a routine. */
    public String routineId() {
        return routineId;
    }

    public SessionDto toDto() {
        return new SessionDto(id.id(), weekday, time, kind, routineId, runKind, durationSeconds, distanceMeters, notes);
    }

    public SessionVersionDto version() {
        return new SessionVersionDto(toDto(), id.validFrom(), validUntil);
    }
}
