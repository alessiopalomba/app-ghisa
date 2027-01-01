package io.github.alessiopalomba.ghisa.service.metrics;

import io.github.alessiopalomba.ghisa.model.dto.exercises.ExerciseDetailDto;
import io.github.alessiopalomba.ghisa.model.dto.exercises.ExercisePointDto;
import io.github.alessiopalomba.ghisa.model.dto.metrics.SignalDto;
import io.github.alessiopalomba.ghisa.model.metrics.SignalLevel;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Set;

/**
 * Signals about each exercise's estimated 1RM over the sessions: stalled, or going up. Exercises that work an
 * injured muscle are left to {@link InjurySignals}: no push to progress there.
 */
final class ProgressSignals {

    static final int MIN_SESSIONS_FOR_PLATEAU = 3;
    static final double SAME_WITHIN = 1.01;
    static final double PROGRESS_ABOVE = 1.02;

    private ProgressSignals() {}

    static List<SignalDto> of(List<ExerciseDetailDto> exercises, Set<String> injuredMuscles) {
        List<SignalDto> signals = new ArrayList<>();
        for (ExerciseDetailDto exercise : exercises) {
            String muscle = exercise.summary().primaryMuscleGroup();
            if (muscle != null && injuredMuscles.contains(muscle)) {
                continue;
            }
            List<Double> oneRepMax = exercise.history().stream()
                    .map(ExercisePointDto::oneRepMaxKg)
                    .filter(Objects::nonNull)
                    .toList();
            if (oneRepMax.size() < 2) {
                continue;
            }
            double first = oneRepMax.getFirst();
            double last = oneRepMax.getLast();
            double previous = oneRepMax.get(oneRepMax.size() - 2);
            String title = exercise.summary().title();
            String id = exercise.summary().templateId();
            if (oneRepMax.size() >= MIN_SESSIONS_FOR_PLATEAU && last <= previous * SAME_WITHIN) {
                signals.add(new SignalDto(
                        "PLATEAU",
                        SignalLevel.INFO,
                        title + ": fermo",
                        "1RM stimato nelle ultime sedute: " + trail(oneRepMax) + ". Prova +2,5 kg o +1 ripetizione.",
                        id));
            } else if (last > first * PROGRESS_ABOVE) {
                long percent = Math.round((last / first - 1) * 100);
                signals.add(new SignalDto(
                        "PROGRESS",
                        SignalLevel.GOOD,
                        title + ": +" + percent + "%",
                        "1RM stimato da " + SignalText.kg(first) + " a " + SignalText.kg(last) + " in "
                                + oneRepMax.size() + " sedute.",
                        id));
            }
        }
        return signals;
    }

    private static String trail(List<Double> values) {
        List<Double> lastThree = values.subList(Math.max(0, values.size() - 3), values.size());
        return String.join(" → ", lastThree.stream().map(SignalText::kg).toList());
    }
}
