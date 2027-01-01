package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.exception.ReviewConflictException;
import io.github.alessiopalomba.ghisa.model.dto.MorningDto;
import io.github.alessiopalomba.ghisa.model.dto.ReviewApplyDto;
import io.github.alessiopalomba.ghisa.model.dto.ReviewStateDto;
import io.github.alessiopalomba.ghisa.model.dto.SessionDto;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Writes what the user accepted of a weekly review: both changes or neither. */
@Service
public class ReviewService {

    private final ScheduleService schedule;
    private final MorningService morning;
    private final InjuryService injuries;
    private final RunService runs;

    public ReviewService(ScheduleService schedule, MorningService morning, InjuryService injuries, RunService runs) {
        this.schedule = schedule;
        this.morning = morning;
        this.injuries = injuries;
        this.runs = runs;
    }

    @Transactional
    public ReviewStateDto apply(ReviewApplyDto request, LocalDate today) {
        ReviewStateDto before = request.before();
        WorkoutValidator.require(
                before != null && before.schedule() != null && before.morning() != null,
                "Manca com'erano i dati prima");
        List<SessionDto> sessions = request.schedule();
        WorkoutValidator.require(sessions != null || request.morning() != null, "Niente da applicare");
        schedule.lock();
        morning.lock();
        List<SessionDto> current = schedule.current();
        if (!new HashSet<>(current).equals(new HashSet<>(before.schedule()))
                || !morning.routine().exercises().equals(before.morning())) {
            throw new ReviewConflictException("I dati sono cambiati: chiedi di nuovo la revisione.");
        }
        if (sessions != null) {
            WorkoutValidator.require(
                    sessions.equals(ReviewRules.hold(current, sessions, injuries.list(), runs.all(), today)),
                    "Programma non valido: chiedi di nuovo la revisione.");
            schedule.replace(sessions, today);
        }
        if (request.morning() != null) {
            WorkoutValidator.require(!request.morning().isEmpty(), "La routine del mattino è vuota");
            morning.replace(new MorningDto(request.morning()));
        }
        return new ReviewStateDto(schedule.current(), morning.routine().exercises());
    }
}
