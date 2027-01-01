package io.github.alessiopalomba.ghisa.model.profile;

import io.github.alessiopalomba.ghisa.model.dto.profile.AthleteProfileDto;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalTime;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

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

    /** Comma-separated weekday numbers, 1 = Monday. */
    @Column(name = "training_weekdays")
    private String trainingWeekdays;

    @Column(name = "training_time")
    private LocalTime trainingTime;

    private String allergies;

    private String kitchen;

    private String budget;

    @Column(name = "food_tastes")
    private String foodTastes;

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
        trainingWeekdays = weekdays(input.trainingWeekdays());
        trainingTime = input.trainingTime();
        allergies = text(input.allergies());
        kitchen = text(input.kitchen());
        budget = text(input.budget());
        foodTastes = text(input.foodTastes());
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
                preferences,
                trainingWeekdays == null
                        ? null
                        : Arrays.stream(trainingWeekdays.split(","))
                                .map(Integer::valueOf)
                                .toList(),
                trainingTime,
                allergies,
                kitchen,
                budget,
                foodTastes);
    }

    private static String weekdays(List<Integer> days) {
        return days == null || days.isEmpty()
                ? null
                : days.stream().distinct().sorted().map(String::valueOf).collect(Collectors.joining(","));
    }

    private static String text(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }
}
