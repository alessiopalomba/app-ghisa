package io.github.alessiopalomba.ghisa.service.coach.parser;

import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryDto;
import io.github.alessiopalomba.ghisa.model.dto.week.RunDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionDto;
import io.github.alessiopalomba.ghisa.model.week.RunKind;
import io.github.alessiopalomba.ghisa.model.week.SessionKind;
import io.github.alessiopalomba.ghisa.service.week.ScheduleValidator;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * What a new weekly program proposed by the review must respect, when it is proposed and when it is applied: no
 * routine that was not planned, none of the planned ones gone, and the run limits of {@link RunAdviceParser}.
 * A session left as it is keeps what the user wrote, an injury aside.
 */
public final class ReviewRules {

    private ReviewRules() {}

    /** The program held inside the rules, or {@code null} when it cannot be taken at all. */
    public static List<SessionDto> hold(
            List<SessionDto> current,
            List<SessionDto> proposed,
            List<InjuryDto> injuries,
            List<RunDto> runs,
            LocalDate today) {
        try {
            ScheduleValidator.sessions(proposed);
        } catch (InvalidRequestException e) {
            return null;
        }
        if (proposed.isEmpty() || !routines(proposed).equals(routines(current))) {
            return null;
        }
        Map<UUID, SessionDto> old = current.stream().collect(Collectors.toMap(SessionDto::id, Function.identity()));
        boolean injured = RunAdviceParser.injured(injuries);
        int maxSeconds = RunAdviceParser.maxSeconds(runs, today);
        double maxMeters = RunAdviceParser.maxMeters(runs, today);
        return proposed.stream()
                .map(s -> held(s, old.get(s.id()), injured, maxSeconds, maxMeters))
                .toList();
    }

    private static Set<String> routines(List<SessionDto> sessions) {
        return sessions.stream()
                .filter(s -> s.kind() == SessionKind.ROUTINE)
                .map(SessionDto::routineId)
                .collect(Collectors.toSet());
    }

    private static SessionDto held(SessionDto s, SessionDto old, boolean injured, int maxSeconds, double maxMeters) {
        boolean run = s.kind() == SessionKind.RUN;
        RunKind kind = run ? s.runKind() : null;
        if (injured && (kind == RunKind.INTERVALS || kind == RunKind.TEMPO)) {
            kind = RunKind.EASY;
        }
        Integer seconds = run ? s.durationSeconds() : null;
        Double meters = run ? s.distanceMeters() : null;
        // What the session already asked is the user's own choice, not a jump.
        if (seconds != null) {
            Integer was = old == null ? null : old.durationSeconds();
            seconds = Math.min(seconds, Math.max(maxSeconds, Objects.requireNonNullElse(was, 0)));
        }
        if (meters != null) {
            Double was = old == null ? null : old.distanceMeters();
            meters = Math.min(meters, Math.max(maxMeters, Objects.requireNonNullElse(was, 0.0)));
        }
        if (s.equals(old) && Objects.equals(kind, s.runKind())) {
            return s;
        }
        return new SessionDto(
                s.id(),
                s.weekday(),
                s.time(),
                s.kind(),
                s.kind() == SessionKind.ROUTINE ? s.routineId() : null,
                kind,
                seconds,
                meters,
                s.notes());
    }
}
