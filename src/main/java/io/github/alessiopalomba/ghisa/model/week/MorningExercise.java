package io.github.alessiopalomba.ghisa.model.week;

import io.github.alessiopalomba.ghisa.model.dto.week.MorningExerciseDto;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

/** One exercise of the morning routine (table {@code morning_exercise}, ADR 0033). */
@Entity
@Table(name = "morning_exercise")
public class MorningExercise {

    @EmbeddedId
    private MorningExerciseId id;

    private String name;
    private int sets;
    private Integer reps;
    private Integer seconds;

    /** For JPA only. */
    protected MorningExercise() {}

    public MorningExercise(MorningExerciseId id, MorningExerciseDto exercise) {
        this.id = id;
        name = exercise.name();
        sets = exercise.sets();
        reps = exercise.reps();
        seconds = exercise.seconds();
    }

    public MorningExerciseDto toDto() {
        return new MorningExerciseDto(name, sets, reps, seconds);
    }
}
