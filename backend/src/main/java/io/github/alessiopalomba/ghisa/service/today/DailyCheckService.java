package io.github.alessiopalomba.ghisa.service.today;

import io.github.alessiopalomba.ghisa.model.dto.today.DailyCheckDto;
import io.github.alessiopalomba.ghisa.model.dto.today.DailyCheckInputDto;
import io.github.alessiopalomba.ghisa.model.today.DailyCheck;
import io.github.alessiopalomba.ghisa.model.today.DailyCheckId;
import io.github.alessiopalomba.ghisa.repository.today.DailyCheckRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import io.github.alessiopalomba.ghisa.service.account.RowQuota;
import io.github.alessiopalomba.ghisa.service.history.WorkoutValidator;
import io.github.alessiopalomba.ghisa.service.week.ScheduleValidator;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The current user's morning checks (ADR 0040). What they say never goes in a log or an error message. */
@Service
public class DailyCheckService {

    static final int MAX_NOTE = 500;

    private final DailyCheckRepository checks;
    private final CurrentUser currentUser;
    private final RowQuota quota;

    public DailyCheckService(DailyCheckRepository checks, CurrentUser currentUser, RowQuota quota) {
        this.checks = checks;
        this.currentUser = currentUser;
        this.quota = quota;
    }

    /** The last seven, newest first. */
    @Transactional(readOnly = true)
    public List<DailyCheckDto> recent() {
        return checks.findTop7ByIdUserIdOrderByIdDateDesc(currentUser.id()).stream()
                .map(DailyCheck::toDto)
                .toList();
    }

    /** Creates the check of the day or replaces it: sending it twice keeps one. */
    @Transactional
    public DailyCheckDto save(LocalDate date, DailyCheckInputDto input, LocalDate today) {
        ScheduleValidator.past(date, today);
        WorkoutValidator.require(
                isScore(input.sleep()) && isScore(input.energy()) && isScore(input.soreness()),
                "Sonno, energia e dolori: da 1 a 5");
        WorkoutValidator.require(
                input.note() == null
                        || input.note().length() <= MAX_NOTE && input.note().indexOf(0) < 0,
                "Nota: al massimo " + MAX_NOTE + " caratteri");
        DailyCheckId id = new DailyCheckId(currentUser.id(), date);
        checks.lock("check/" + id.userId() + "/" + date);
        DailyCheck check = checks.findById(id).orElseGet(() -> {
            quota.requireRoomFor(RowQuota.Kind.DAILY_CHECKS);
            return new DailyCheck(id);
        });
        check.apply(input);
        return checks.save(check).toDto();
    }

    private static boolean isScore(Integer value) {
        return value != null && value >= 1 && value <= 5;
    }
}
