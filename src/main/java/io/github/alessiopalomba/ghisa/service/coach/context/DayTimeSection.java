package io.github.alessiopalomba.ghisa.service.coach.context;

import io.github.alessiopalomba.ghisa.model.dto.profile.DayTimesDto;
import java.util.stream.Collectors;

/** The wake-up and meal times as the coach reads them, one line. */
final class DayTimeSection {

    private DayTimeSection() {}

    static String of(DayTimesDto times) {
        String text = times.meals().stream()
                // Line breaks are flattened, so that a meal name cannot look like another section.
                .map(m -> m.name().replaceAll("\\s+", " ") + " " + m.time())
                .collect(Collectors.joining(", "));
        if (times.wakeTime() != null) {
            text = "sveglia " + times.wakeTime() + (text.isEmpty() ? "" : ", " + text);
        }
        return "\n== ORARI DI SVEGLIA E PASTI\n" + (text.isEmpty() ? "non indicati" : text) + "\n";
    }
}
