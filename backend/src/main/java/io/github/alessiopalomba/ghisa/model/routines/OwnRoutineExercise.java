package io.github.alessiopalomba.ghisa.model.routines;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** One exercise of an {@link OwnRoutine} (table {@code own_routine_exercise}). */
@Embeddable
public record OwnRoutineExercise(
        @Column(name = "exercise_index") int exerciseIndex,
        @Column(name = "template_id") String templateId,
        @Column(name = "title") String title,
        @Column(name = "rest_seconds") Integer restSeconds,
        @Column(name = "notes") String notes) {}
