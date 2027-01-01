package io.github.alessiopalomba.ghisa.service.week;

import io.github.alessiopalomba.ghisa.model.dto.week.MorningDto;
import io.github.alessiopalomba.ghisa.model.dto.week.MorningExerciseDto;
import io.github.alessiopalomba.ghisa.model.week.MorningDay;
import io.github.alessiopalomba.ghisa.model.week.MorningDayId;
import io.github.alessiopalomba.ghisa.model.week.MorningExercise;
import io.github.alessiopalomba.ghisa.model.week.MorningExerciseId;
import io.github.alessiopalomba.ghisa.repository.week.MorningDayRepository;
import io.github.alessiopalomba.ghisa.repository.week.MorningExerciseRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import io.github.alessiopalomba.ghisa.service.account.RowQuota;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The current user's morning routine and the days they did it (ADR 0033). */
@Service
public class MorningService {

    private final MorningExerciseRepository exercises;
    private final MorningDayRepository days;
    private final CurrentUser currentUser;
    private final RowQuota quota;

    public MorningService(
            MorningExerciseRepository exercises, MorningDayRepository days, CurrentUser currentUser, RowQuota quota) {
        this.exercises = exercises;
        this.days = days;
        this.currentUser = currentUser;
        this.quota = quota;
    }

    @Transactional(readOnly = true)
    public MorningDto routine() {
        return new MorningDto(exercises.findByIdUserIdOrderByIdPositionAsc(currentUser.id()).stream()
                .map(MorningExercise::toDto)
                .toList());
    }

    /** Holds the routine still until the transaction ends. */
    @Transactional
    public void lock() {
        exercises.lock("morning/" + currentUser.id());
    }

    @Transactional
    public MorningDto replace(MorningDto content) {
        ScheduleValidator.morning(content.exercises());
        UUID user = currentUser.id();
        exercises.lock("morning/" + user);
        exercises.deleteOf(user);
        List<MorningExerciseDto> all = content.exercises();
        exercises.saveAll(IntStream.range(0, all.size())
                .mapToObj(i -> new MorningExercise(new MorningExerciseId(user, i), all.get(i)))
                .toList());
        return new MorningDto(all);
    }

    @Transactional(readOnly = true)
    public List<LocalDate> days() {
        return days.findByIdUserIdOrderByIdDateAsc(currentUser.id()).stream()
                .map(d -> d.id().date())
                .toList();
    }

    /** Marking the same day twice keeps one. */
    @Transactional
    public void done(LocalDate date, LocalDate today) {
        ScheduleValidator.past(date, today);
        MorningDayId id = new MorningDayId(currentUser.id(), date);
        days.lock("morning-day/" + id.userId() + "/" + date);
        if (!days.existsById(id)) {
            quota.requireRoomFor(RowQuota.Kind.MORNING_DAYS);
            days.save(new MorningDay(id));
        }
    }

    @Transactional
    public void undone(LocalDate date) {
        days.findById(new MorningDayId(currentUser.id(), date)).ifPresent(days::delete);
    }
}
