package io.github.alessiopalomba.ghisa.model.week;

import io.github.alessiopalomba.ghisa.model.UserItemId;
import io.github.alessiopalomba.ghisa.model.dto.week.RunDto;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.time.LocalDate;

/** A run typed in by the user (table {@code run}, ADR 0033). */
@Entity
@Table(name = "run")
public class Run {

    @EmbeddedId
    private UserItemId id;

    private LocalDate date;

    @Enumerated(EnumType.STRING)
    private RunKind kind;

    private Integer durationSeconds;
    private Double distanceMeters;
    private Integer effort;
    private String notes;

    /** For JPA only. */
    protected Run() {}

    public Run(UserItemId id) {
        this.id = id;
    }

    public void apply(RunDto run) {
        date = run.date();
        kind = run.kind();
        durationSeconds = run.durationSeconds();
        distanceMeters = run.distanceMeters();
        effort = run.effort();
        notes = run.notes();
    }

    public RunDto toDto() {
        return new RunDto(id.id(), date, kind, durationSeconds, distanceMeters, effort, notes);
    }
}
