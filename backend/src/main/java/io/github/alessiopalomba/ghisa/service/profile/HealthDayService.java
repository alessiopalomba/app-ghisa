package io.github.alessiopalomba.ghisa.service.profile;

import io.github.alessiopalomba.ghisa.model.dto.profile.HealthDayDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.HealthSummaryDto;
import io.github.alessiopalomba.ghisa.model.profile.HealthDay;
import io.github.alessiopalomba.ghisa.model.profile.HealthDayId;
import io.github.alessiopalomba.ghisa.repository.account.HealthTokenRepository;
import io.github.alessiopalomba.ghisa.repository.account.UserDataRepository;
import io.github.alessiopalomba.ghisa.repository.profile.HealthDayRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import io.github.alessiopalomba.ghisa.service.account.RowQuota;
import io.github.alessiopalomba.ghisa.service.history.WorkoutValidator;
import io.github.alessiopalomba.ghisa.service.week.ScheduleValidator;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The current user's days of Apple Health (ADR 0041). The values never go in a log or an error message. */
@Service
public class HealthDayService {

    private static final int NIGHTS = 7;
    private static final int MAX_DAYS = 62;
    /** The same limits as the table {@code health_day}. */
    private static final String WEIGHT_RANGE = "weightKg: da 30 a 300";

    private final HealthDayRepository days;
    private final HealthTokenRepository tokens;
    private final UserDataRepository data;
    private final CurrentUser currentUser;
    private final RowQuota quota;

    public HealthDayService(
            HealthDayRepository days,
            HealthTokenRepository tokens,
            UserDataRepository data,
            CurrentUser currentUser,
            RowQuota quota) {
        this.days = days;
        this.tokens = tokens;
        this.data = data;
        this.currentUser = currentUser;
        this.quota = quota;
    }

    /** Creates or completes each day: sending the same days twice changes nothing. Returns how many were stored. */
    @Transactional
    public int save(List<HealthDayDto> incoming, LocalDate today) {
        WorkoutValidator.require(incoming.size() <= MAX_DAYS, "days: al massimo " + MAX_DAYS);
        incoming.forEach(day -> validate(day, today));
        UUID user = currentUser.id();
        // Waits for a reset or a deletion under way, which take the same lock and remove the key.
        data.lockUntilCommit(user);
        // The very key of this request: a new one made meanwhile does not count.
        boolean current = currentUser
                .accessKeyHash()
                .flatMap(tokens::findByTokenHash)
                .filter(t -> t.userId().equals(user))
                .isPresent();
        if (!current) {
            throw new AccessDeniedException("The key was revoked");
        }
        int saved = 0;
        for (HealthDayDto day : incoming) {
            if (day.weightKg() == null && day.sleepMinutes() == null) {
                continue;
            }
            store(user, day);
            saved++;
        }
        return saved;
    }

    /** A weight typed in the app, for today: it replaces the day's, and the phone may replace it later. */
    @Transactional
    public void weigh(@Nullable Double weightKg, LocalDate today) {
        WorkoutValidator.require(weightKg != null, WEIGHT_RANGE);
        HealthDayDto day = new HealthDayDto(today, weightKg, null);
        validate(day, today);
        UUID user = currentUser.id();
        data.lockUntilCommit(user);
        store(user, day);
    }

    private void store(UUID user, HealthDayDto day) {
        HealthDayId id = new HealthDayId(user, day.date());
        HealthDay row = days.findById(id).orElseGet(() -> {
            quota.requireRoomFor(RowQuota.Kind.HEALTH_DAYS);
            return new HealthDay(id);
        });
        row.apply(day);
        // Flushed, so that the next row counts against the limit.
        days.saveAndFlush(row);
    }

    @Transactional(readOnly = true)
    public HealthSummaryDto summary(LocalDate today) {
        UUID user = currentUser.id();
        return new HealthSummaryDto(
                days
                        .findByIdUserIdAndSleepMinutesNotNullAndIdDateAfterOrderByIdDateDesc(
                                user, today.minusDays(NIGHTS))
                        .stream()
                        .map(HealthDay::toDto)
                        .toList(),
                days.findFirstByIdUserIdAndWeightKgNotNullOrderByIdDateDesc(user)
                        .map(HealthDay::toDto)
                        .orElse(null));
    }

    /** Every day with a weight, oldest first. */
    @Transactional(readOnly = true)
    public List<HealthDayDto> weights() {
        return days.findByIdUserIdAndWeightKgNotNullOrderByIdDateAsc(currentUser.id()).stream()
                .map(HealthDay::toDto)
                .toList();
    }

    private static void validate(HealthDayDto day, LocalDate today) {
        ScheduleValidator.past(day.date(), today);
        WorkoutValidator.require(day.weightKg() == null || day.weightKg() >= 30 && day.weightKg() <= 300, WEIGHT_RANGE);
        WorkoutValidator.require(
                day.sleepMinutes() == null || day.sleepMinutes() >= 1 && day.sleepMinutes() <= 1440,
                "sleepMinutes: da 1 a 1440");
    }
}
