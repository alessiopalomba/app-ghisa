package io.github.alessiopalomba.ghisa.service.coach.context;

import io.github.alessiopalomba.ghisa.model.dto.week.AgendaItemDto;
import io.github.alessiopalomba.ghisa.model.dto.week.MorningExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.week.RunDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionDto;
import io.github.alessiopalomba.ghisa.model.dto.week.WeekDto;
import io.github.alessiopalomba.ghisa.model.week.AgendaStatus;
import io.github.alessiopalomba.ghisa.model.week.SessionKind;
import java.time.DayOfWeek;
import java.time.format.TextStyle;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

/** The weekly program as the coach reads it (ADR 0033): nothing for who has none. */
final class WeekSection {

    private static final int RUNS_SHOWN = 6;
    private static final int DAYS_BACK = 14;
    private static final int DAYS_AHEAD = 7;

    private WeekSection() {}

    static String of(WeekDto week) {
        StringBuilder text = new StringBuilder();
        if (!week.sessions().isEmpty()) {
            text.append("\n== PROGRAMMA SETTIMANALE\n");
            week.sessions()
                    .forEach(s -> text.append("- ")
                            .append(s.weekday() == null ? "ogni giorno" : day(DayOfWeek.of(s.weekday())))
                            .append(' ')
                            .append(s.time())
                            .append(' ')
                            .append(what(s, title(week, s)))
                            .append('\n'));
            days(text, week);
        }
        if (!week.morning().exercises().isEmpty()) {
            text.append("\n== ROUTINE DEL MATTINO\n")
                    .append(week.morning().exercises().stream()
                            .map(WeekSection::exercise)
                            .collect(Collectors.joining("; ")))
                    .append('\n');
        }
        if (!week.runs().isEmpty()) {
            text.append("\n== CORSE (ultime ").append(RUNS_SHOWN).append(", dalla più recente)\n");
            List<RunDto> runs = week.runs();
            for (int i = runs.size() - 1; i >= Math.max(0, runs.size() - RUNS_SHOWN); i--) {
                text.append(run(runs.get(i)));
            }
        }
        return text.toString();
    }

    /** The titles of the strength routines are known from the agenda. */
    private static String title(WeekDto week, SessionDto session) {
        return week.agenda().items().stream()
                .filter(i -> session.routineId() != null
                        && session.routineId().equals(i.session().routineId()))
                .map(AgendaItemDto::title)
                .filter(java.util.Objects::nonNull)
                .findFirst()
                .orElse(null);
    }

    private static void days(StringBuilder text, WeekDto week) {
        var today = week.agenda().today();
        String missed = week.agenda().items().stream()
                .filter(i -> i.date().isAfter(today.minusDays(DAYS_BACK + 1))
                        && !i.date().isAfter(today))
                .filter(i -> i.status() == AgendaStatus.SKIPPED || i.status() == AgendaStatus.MOVED)
                .map(i -> i.date() + " " + what(i.session(), i.title())
                        + (i.movedTo() == null ? "" : " (spostata al " + i.movedTo() + ")"))
                .collect(Collectors.joining("; "));
        if (!missed.isEmpty()) {
            text.append("Saltate negli ultimi ")
                    .append(DAYS_BACK)
                    .append(" giorni: ")
                    .append(missed)
                    .append('\n');
        }
        String moved = week.agenda().items().stream()
                .filter(i -> i.movedFrom() != null && !i.date().isBefore(today))
                .map(i -> what(i.session(), i.title()) + " dal " + i.movedFrom() + " al " + i.date() + " alle "
                        + i.session().time())
                .collect(Collectors.joining("; "));
        if (!moved.isEmpty()) {
            text.append("Spostate a mano: ").append(moved).append('\n');
        }
        String next = week.agenda().items().stream()
                .filter(i -> !i.date().isBefore(today) && i.date().isBefore(today.plusDays(DAYS_AHEAD)))
                .filter(i -> i.session().kind() == SessionKind.ROUTINE && i.status() != AgendaStatus.SKIPPED)
                .map(i -> i.date() + " " + what(i.session(), i.title())
                        + (i.status() == AgendaStatus.DONE ? " (fatta)" : i.recovery() ? " (recupero)" : ""))
                .collect(Collectors.joining("; "));
        if (!next.isEmpty()) {
            text.append("Forza nei prossimi giorni (dopo gli slittamenti): ")
                    .append(next)
                    .append('\n');
        }
    }

    private static String what(SessionDto session, String title) {
        String notes = session.notes() == null ? "" : " (" + session.notes() + ")";
        return switch (session.kind()) {
            case ROUTINE -> "forza " + (title == null ? "(scheda non trovata)" : title) + notes;
            case RUN ->
                "corsa"
                        + (session.runKind() == null
                                ? ""
                                : " " + session.runKind().label())
                        + amounts(session.durationSeconds(), session.distanceMeters()) + notes;
            case MORNING -> "routine del mattino" + notes;
            case REST -> "riposo" + notes;
        };
    }

    private static String exercise(MorningExerciseDto e) {
        return e.name() + " " + e.sets() + "x" + (e.reps() != null ? e.reps() : e.seconds() + " s");
    }

    private static String run(RunDto r) {
        return "- " + r.date() + " " + r.kind().label() + amounts(r.durationSeconds(), r.distanceMeters())
                + (r.effort() == null ? "" : ", sforzo " + r.effort() + "/10")
                + (r.notes() == null ? "" : ", " + r.notes()) + "\n";
    }

    private static String amounts(Integer seconds, Double meters) {
        String text = (meters == null ? "" : String.format(Locale.ROOT, " %.2f km", meters / 1000))
                + (seconds == null ? "" : " " + seconds / 60 + " min");
        if (seconds == null || meters == null) {
            return text;
        }
        long pace = Math.round(seconds / (meters / 1000));
        return text + String.format(Locale.ROOT, " (%d:%02d/km)", pace / 60, pace % 60);
    }

    private static String day(DayOfWeek day) {
        return day.getDisplayName(TextStyle.FULL, Locale.ITALIAN);
    }
}
