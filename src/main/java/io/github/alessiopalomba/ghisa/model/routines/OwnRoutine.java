package io.github.alessiopalomba.ghisa.model.routines;

import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineSetDto;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

/** A routine made in Ghisa (table {@code own_routine}, ADR 0029), with its exercises and sets. */
@Entity
@Table(name = "own_routine")
public class OwnRoutine {

    @EmbeddedId
    private OwnRoutineId id;

    @Column(nullable = false)
    private String title;

    private String folder;

    /** The Hevy routine this one was imported from; {@code null} if it was made here. Never changes. */
    @Column(name = "source_hevy_id")
    private String sourceHevyId;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** Written only by the repository's queries, so that saving the content never undoes an archive or a restore. */
    @Column(name = "archived_at", updatable = false)
    private Instant archivedAt;

    @ElementCollection
    @CollectionTable(
            name = "own_routine_exercise",
            joinColumns = {
                @JoinColumn(name = "user_id", referencedColumnName = "user_id"),
                @JoinColumn(name = "routine_id", referencedColumnName = "id")
            })
    private List<OwnRoutineExercise> exercises = new ArrayList<>();

    @ElementCollection
    @CollectionTable(
            name = "own_routine_set",
            joinColumns = {
                @JoinColumn(name = "user_id", referencedColumnName = "user_id"),
                @JoinColumn(name = "routine_id", referencedColumnName = "id")
            })
    private List<OwnRoutineSet> sets = new ArrayList<>();

    /** For JPA only. */
    protected OwnRoutine() {}

    public OwnRoutine(OwnRoutineId id, String sourceHevyId) {
        this.id = id;
        this.sourceHevyId = sourceHevyId;
    }

    /** The new content takes the place of the whole routine; where it came from stays. */
    public void replace(OwnRoutineDto content, Instant now) {
        this.title = content.title();
        this.folder = content.folder();
        this.updatedAt = now;
        this.exercises.clear();
        this.sets.clear();
        for (int i = 0; i < content.exercises().size(); i++) {
            OwnRoutineExerciseDto exercise = content.exercises().get(i);
            exercises.add(new OwnRoutineExercise(
                    i, exercise.templateId(), exercise.title(), exercise.restSeconds(), exercise.notes()));
            for (int j = 0; j < exercise.sets().size(); j++) {
                OwnRoutineSetDto set = exercise.sets().get(j);
                sets.add(new OwnRoutineSet(
                        i,
                        j,
                        set.type(),
                        set.weightKg(),
                        set.reps(),
                        set.repsMax(),
                        set.durationSeconds(),
                        set.distanceMeters()));
            }
        }
    }

    public UUID ownId() {
        return id.id();
    }

    public String title() {
        return title;
    }

    public String folder() {
        return folder;
    }

    public String sourceHevyId() {
        return sourceHevyId;
    }

    /** {@code null} while the routine is in use. */
    public Instant archivedAt() {
        return archivedAt;
    }

    public Instant updatedAt() {
        return updatedAt;
    }

    public OwnRoutineDto toDto() {
        List<OwnRoutineExerciseDto> content = exercises.stream()
                .sorted(Comparator.comparingInt(OwnRoutineExercise::exerciseIndex))
                .map(e -> new OwnRoutineExerciseDto(
                        e.templateId(),
                        e.title(),
                        e.restSeconds(),
                        e.notes(),
                        sets.stream()
                                .filter(s -> s.exerciseIndex() == e.exerciseIndex())
                                .sorted(Comparator.comparingInt(OwnRoutineSet::setIndex))
                                .map(OwnRoutineSet::toDto)
                                .toList()))
                .toList();
        return new OwnRoutineDto(id.id(), title, folder, sourceHevyId, updatedAt, content, null);
    }
}
