package io.github.alessiopalomba.ghisa.model.history;

import io.github.alessiopalomba.ghisa.model.dto.history.OwnWorkoutDto;
import io.github.alessiopalomba.ghisa.model.dto.history.SetDto;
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

/** A workout recorded in Ghisa (table {@code workout}, ADR 0028), with its sets. */
@Entity
@Table(name = "workout")
public class Workout {

    @EmbeddedId
    private WorkoutId id;

    @Column(nullable = false)
    private String title;

    @Column(name = "routine_id")
    private String routineId;

    @Column(name = "start_time", nullable = false)
    private Instant startTime;

    @Column(name = "end_time", nullable = false)
    private Instant endTime;

    @ElementCollection
    @CollectionTable(
            name = "workout_set",
            joinColumns = {
                @JoinColumn(name = "user_id", referencedColumnName = "user_id"),
                @JoinColumn(name = "workout_id", referencedColumnName = "id")
            })
    private List<WorkoutSet> sets = new ArrayList<>();

    /** For JPA only. */
    protected Workout() {}

    public Workout(WorkoutId id, OwnWorkoutDto content) {
        this.id = id;
        replace(content);
    }

    /** The new content takes the place of the whole workout, sets included. */
    public void replace(OwnWorkoutDto content) {
        this.title = content.title();
        this.routineId = content.routineId();
        this.startTime = content.startTime();
        this.endTime = content.endTime();
        this.sets.clear();
        content.sets().forEach(set -> this.sets.add(WorkoutSet.of(set)));
    }

    public OwnWorkoutDto toDto() {
        return new OwnWorkoutDto(id.id(), title, routineId, startTime, endTime, orderedSets());
    }

    /** The database gives the sets back in no particular order. */
    private List<SetDto> orderedSets() {
        return sets.stream()
                .sorted(Comparator.comparingInt(WorkoutSet::exerciseIndex).thenComparingInt(WorkoutSet::setIndex))
                .map(WorkoutSet::toDto)
                .toList();
    }
}
