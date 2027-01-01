package io.github.alessiopalomba.ghisa.service.account;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.config.LimitProperties;
import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.account.UserRole;
import io.github.alessiopalomba.ghisa.repository.account.AppUserRepository;
import io.github.alessiopalomba.ghisa.repository.account.UserDataRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import java.util.UUID;
import java.util.function.ToIntFunction;
import org.springframework.stereotype.Service;

/**
 * Refuses a new row when an ordinary user already has the most they may keep. Ask only before creating, never before
 * changing. Writes running at the same instant may pass the ceiling by a few rows.
 */
@Service
public class RowQuota {

    /** The tables that grow with use, and how the user calls their rows. */
    public enum Kind {
        WORKOUTS("workout", "allenamenti", LimitProperties::workouts),
        ROUTINES("own_routine", "schede", LimitProperties::routines),
        FOODS("food", "alimenti", LimitProperties::foods),
        SAVED_MEALS("saved_meal", "pasti salvati", LimitProperties::savedMeals),
        MEAL_ENTRIES("meal_entry", "voci del diario", LimitProperties::mealEntries),
        SUPPLEMENTS("supplement", "integratori", LimitProperties::supplements),
        SUPPLEMENT_INTAKES("supplement_intake", "integratori segnati come presi", LimitProperties::supplementIntakes),
        INJURIES("injury", "infortuni", LimitProperties::injuries),
        PLANS("training_plan", "piani", LimitProperties::plans),
        SCHEDULE("weekly_session", "modifiche al programma settimanale", LimitProperties::scheduleRows),
        CHOICES("session_choice", "giorni segnati nel programma", LimitProperties::sessionChoices),
        MORNING_DAYS("morning_done", "giorni della routine del mattino", LimitProperties::morningDays),
        RUNS("run", "corse", LimitProperties::runs),
        DAILY_CHECKS("daily_check", "check del mattino", LimitProperties::dailyChecks),
        HEALTH_DAYS("health_day", "giorni ricevuti da Salute", LimitProperties::healthDays);

        private final String table;
        private final String name;
        private final ToIntFunction<LimitProperties> max;

        Kind(String table, String name, ToIntFunction<LimitProperties> max) {
            this.table = table;
            this.name = name;
            this.max = max;
        }
    }

    private final UserDataRepository data;
    private final AppUserRepository users;
    private final CurrentUser currentUser;
    private final GhisaProperties ghisa;
    private final LimitProperties limits;

    public RowQuota(
            UserDataRepository data,
            AppUserRepository users,
            CurrentUser currentUser,
            GhisaProperties ghisa,
            LimitProperties limits) {
        this.data = data;
        this.users = users;
        this.currentUser = currentUser;
        this.ghisa = ghisa;
        this.limits = limits;
    }

    public void requireRoomFor(Kind kind) {
        UUID user = currentUser.id();
        int max = kind.max.applyAsInt(limits);
        if (data.count(kind.table, user) >= max && !isAdministrator(user)) {
            throw new InvalidRequestException("Hai raggiunto il limite di " + max + " " + kind.name
                    + " per account: cancellane qualcuno per aggiungerne altri.");
        }
    }

    private boolean isAdministrator(UUID user) {
        return user.equals(ghisa.userId())
                || users.findById(user).filter(u -> u.role() == UserRole.ADMIN).isPresent();
    }
}
