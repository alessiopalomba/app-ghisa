package io.github.alessiopalomba.ghisa.service.coach.context;

import io.github.alessiopalomba.ghisa.model.dto.today.DailyCheckDto;
import io.github.alessiopalomba.ghisa.service.coach.parser.ClaudeJson;
import java.time.LocalDate;
import java.util.List;

/** The morning checks as the coach reads them (ADR 0040): nothing for who has none. */
final class CheckSection {

    private static final int OLD_NOTE_CHARS = 80;

    private CheckSection() {}

    static String of(List<DailyCheckDto> checks, LocalDate today) {
        if (checks.isEmpty()) {
            return "";
        }
        StringBuilder text = new StringBuilder("\n== COME STA (check del mattino 1-5; dolori 5 = molto forti)\n");
        checks.stream()
                .filter(c -> c.date().equals(today))
                .forEach(c -> text.append("Oggi le regole fisse dicono ")
                        .append(c.verdict())
                        .append(": ")
                        .append(c.reason())
                        .append('\n'));
        for (DailyCheckDto c : checks) {
            text.append("- ")
                    .append(c.date())
                    .append(" sonno ")
                    .append(c.sleep())
                    .append(", energia ")
                    .append(c.energy())
                    .append(", dolori ")
                    .append(c.soreness())
                    .append(note(c, today))
                    .append('\n');
        }
        return text.toString();
    }

    /** On one line, so it cannot pass for a section of the context; today's is whole. */
    private static String note(DailyCheckDto check, LocalDate today) {
        if (check.note() == null) {
            return "";
        }
        String note = check.note().replaceAll("\\s+", " ");
        return "; " + (check.date().equals(today) ? note : ClaudeJson.cut(note, OLD_NOTE_CHARS));
    }
}
