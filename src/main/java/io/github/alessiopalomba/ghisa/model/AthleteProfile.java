package io.github.alessiopalomba.ghisa.model;

import io.github.alessiopalomba.ghisa.model.dto.AthleteProfileDto;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** A user's athlete profile (table {@code athlete_profile}, ADR 0026). Blank answers are stored as no answer. */
@Entity
@Table(name = "athlete_profile")
public class AthleteProfile {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    private String goal;

    @Column(name = "birth_year")
    private Integer birthYear;

    @Enumerated(EnumType.STRING)
    private Sex sex;

    @Column(name = "height_cm")
    private Integer heightCm;

    @Column(name = "training_years")
    private Integer trainingYears;

    @Column(name = "days_per_week")
    private Integer daysPerWeek;

    @Column(name = "minutes_per_session")
    private Integer minutesPerSession;

    private String equipment;

    @Column(name = "health_notes")
    private String healthNotes;

    private String preferences;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected AthleteProfile() {}

    public AthleteProfile(UUID userId) {
        this.userId = userId;
    }

    public void apply(AthleteProfileDto input, Instant now) {
        goal = text(input.goal());
        birthYear = input.birthYear();
        sex = input.sex();
        heightCm = input.heightCm();
        trainingYears = input.trainingYears();
        daysPerWeek = input.daysPerWeek();
        minutesPerSession = input.minutesPerSession();
        equipment = text(input.equipment());
        healthNotes = text(input.healthNotes());
        preferences = text(input.preferences());
        updatedAt = now;
    }

    public AthleteProfileDto toDto() {
        return new AthleteProfileDto(
                goal,
                birthYear,
                sex,
                heightCm,
                trainingYears,
                daysPerWeek,
                minutesPerSession,
                equipment,
                healthNotes,
                preferences);
    }

    private static String text(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }
}
