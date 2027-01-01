package io.github.alessiopalomba.ghisa.service.metrics;

import io.github.alessiopalomba.ghisa.model.dto.metrics.MuscleVolumeDto;
import io.github.alessiopalomba.ghisa.model.dto.metrics.SignalDto;
import io.github.alessiopalomba.ghisa.model.metrics.SignalLevel;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/** Signal about the balance of pushing and pulling sets over the last four weeks with data. */
final class BalanceSignals {

    static final Set<String> PUSH = Set.of("chest", "shoulders", "triceps");
    static final Set<String> PULL = Set.of("lats", "upper_back", "biceps", "traps");
    static final int WEEKS = 4;
    static final int MIN_SETS = 12;
    static final double UNBALANCED_ABOVE = 1.5;

    private BalanceSignals() {}

    static Optional<SignalDto> of(List<MuscleVolumeDto> weekly) {
        if (weekly.isEmpty()) {
            return Optional.empty();
        }
        LocalDate lastWeek = weekly.stream()
                .map(MuscleVolumeDto::weekStart)
                .max(LocalDate::compareTo)
                .orElseThrow();
        LocalDate from = lastWeek.minusWeeks(WEEKS - 1L);
        List<MuscleVolumeDto> window =
                weekly.stream().filter(m -> !m.weekStart().isBefore(from)).toList();
        int push = window.stream()
                .filter(m -> PUSH.contains(m.muscleGroup()))
                .mapToInt(MuscleVolumeDto::sets)
                .sum();
        int pull = window.stream()
                .filter(m -> PULL.contains(m.muscleGroup()))
                .mapToInt(MuscleVolumeDto::sets)
                .sum();
        if (push + pull < MIN_SETS) {
            return Optional.empty();
        }
        String counts =
                push + " serie di spinta contro " + pull + " di trazione (ultime " + WEEKS + " settimane con dati).";
        if (push > pull * UNBALANCED_ABOVE) {
            return Optional.of(new SignalDto(
                    "PUSH_PULL",
                    SignalLevel.WARN,
                    "Poca trazione rispetto alla spinta",
                    counts + " Più dorso (rematori, trazioni, lat machine) bilancia le spalle.",
                    null));
        }
        if (pull > push * UNBALANCED_ABOVE) {
            return Optional.of(new SignalDto(
                    "PUSH_PULL",
                    SignalLevel.WARN,
                    "Poca spinta rispetto alla trazione",
                    counts + " Più petto e spalle riporta l'equilibrio.",
                    null));
        }
        return Optional.empty();
    }
}
