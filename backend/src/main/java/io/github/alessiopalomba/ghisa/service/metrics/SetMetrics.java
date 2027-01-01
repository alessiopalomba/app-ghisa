package io.github.alessiopalomba.ghisa.service.metrics;

import io.github.alessiopalomba.ghisa.model.dto.history.SetDto;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;

/** The per-set arithmetic of ADR 0014, shared by the metrics services. Only working sets (type normal) count. */
final class SetMetrics {

    private static final int MAX_REPS_FOR_ESTIMATE = 12;

    private SetMetrics() {}

    static boolean isWorking(SetDto set) {
        return "normal".equals(set.type());
    }

    /** Weight x reps of a working set; 0 for sets without both (a plank) and for warm-ups. */
    static double volumeKg(SetDto set) {
        return isWorking(set) && set.weightKg() != null && set.reps() != null ? set.weightKg() * set.reps() : 0;
    }

    /** Epley estimate {@code weight x (1 + reps / 30)} to two decimals, only for working sets of 1 to 12 reps; else 0. */
    static double oneRepMaxKg(SetDto set) {
        if (!isWorking(set)
                || set.weightKg() == null
                || set.reps() == null
                || set.reps() < 1
                || set.reps() > MAX_REPS_FOR_ESTIMATE) {
            return 0;
        }
        double estimate = set.reps() == 1 ? set.weightKg() : set.weightKg() * (1 + set.reps() / 30.0);
        return Math.round(estimate * 100) / 100.0;
    }

    /** Heaviest working set, 0 if none carries a weight. */
    static double maxWeightKg(SetDto set) {
        return isWorking(set) && set.weightKg() != null ? set.weightKg() : 0;
    }

    /** The Monday of the week (in the user's zone) the instant falls in. */
    static LocalDate weekStart(Instant instant, ZoneId zone) {
        return instant.atZone(zone).toLocalDate().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }
}
