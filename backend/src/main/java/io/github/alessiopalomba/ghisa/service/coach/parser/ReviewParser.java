package io.github.alessiopalomba.ghisa.service.coach.parser;

import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryDto;
import io.github.alessiopalomba.ghisa.model.dto.week.AgendaItemDto;
import io.github.alessiopalomba.ghisa.model.dto.week.MorningExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.week.ReviewDto;
import io.github.alessiopalomba.ghisa.model.dto.week.RunDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionDto;
import io.github.alessiopalomba.ghisa.model.week.RunKind;
import io.github.alessiopalomba.ghisa.model.week.SessionKind;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.function.Predicate;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/** Checks Claude's weekly review: what the app would not save, or {@link ReviewRules} refuse, is left as it is. */
public final class ReviewParser {

    public static final int DAYS = 7;

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private ReviewParser() {}

    /** The sessions of the last seven days, today included. */
    public static List<AgendaItemDto> lastDays(List<AgendaItemDto> items, LocalDate today) {
        return items.stream()
                .filter(i ->
                        i.date().isAfter(today.minusDays(DAYS)) && !i.date().isAfter(today))
                .toList();
    }

    public static ReviewDto parse(
            String text,
            double costUsd,
            List<SessionDto> current,
            List<MorningExerciseDto> morning,
            List<InjuryDto> injuries,
            List<RunDto> runs,
            LocalDate today) {
        JsonNode root = ClaudeJson.object(text);
        String answer = CoachAnswer.of(root);

        List<SessionDto> schedule = null;
        JsonNode list = root.path("schedule");
        if (list.isArray() && !list.isEmpty()) {
            List<SessionDto> asked = sessions(list, current);
            schedule = asked == null ? null : ReviewRules.hold(current, asked, injuries, runs, today);
            if (schedule != null && tooMuchRunning(current, schedule)) {
                schedule = null;
            }
            // The text was written before the rules: say so, or it would contradict the list.
            if (schedule == null) {
                answer += " (L'app ha scartato le modifiche al programma: non rispettavano le sue regole.)";
            } else if (!schedule.equals(asked)) {
                answer += " (Per prudenza l'app ha ridotto la proposta rispetto a quello che leggi qui.)";
            }
            if (schedule != null && new HashSet<>(schedule).equals(new HashSet<>(current))) {
                schedule = null;
            }
        }

        // All or nothing: the routine is replaced whole, so a dropped exercise would be deleted.
        JsonNode routine = root.path("morning");
        List<MorningExerciseDto> exercises = MorningAdviceParser.exercises(routine);
        if (routine.isArray() && exercises.size() < routine.size()) {
            exercises = List.of();
            answer += " (L'app ha scartato le modifiche alla routine del mattino: alcuni esercizi non erano validi.)";
        }
        return new ReviewDto(
                answer, schedule, exercises.isEmpty() || exercises.equals(morning) ? null : exercises, costUsd);
    }

    /** Our own assumption: at most one more day of running a week, and no more hard days (one if there were none). */
    private static boolean tooMuchRunning(List<SessionDto> current, List<SessionDto> proposed) {
        Predicate<SessionDto> run = s -> s.kind() == SessionKind.RUN;
        Predicate<SessionDto> hard = run.and(s -> s.runKind() == RunKind.INTERVALS || s.runKind() == RunKind.TEMPO);
        return days(proposed, run) > days(current, run) + 1 || days(proposed, hard) > Math.max(1, days(current, hard));
    }

    /** The weekdays with such a session; one of every day counts on all seven. */
    private static long days(List<SessionDto> sessions, Predicate<SessionDto> kind) {
        return sessions.stream()
                .filter(kind)
                .flatMap(s ->
                        s.weekday() == null ? IntStream.rangeClosed(1, DAYS).boxed() : Stream.of(s.weekday()))
                .distinct()
                .count();
    }

    /**
     * The proposed sessions, {@code null} if one is unreadable. A session keeps the code it had, also when Claude
     * gave it back unchanged without it.
     */
    private static List<SessionDto> sessions(JsonNode list, List<SessionDto> current) {
        List<SessionDto> read = new ArrayList<>();
        List<String> codes = new ArrayList<>();
        for (JsonNode node : list) {
            if (!(node instanceof ObjectNode object)) {
                return null;
            }
            codes.add(object.path("id").asString(""));
            ObjectNode copy = object.deepCopy();
            copy.remove("id");
            try {
                read.add(JSON.treeToValue(copy, SessionDto.class));
            } catch (JacksonException e) {
                return null;
            }
        }
        Set<UUID> free = new HashSet<>();
        current.forEach(s -> free.add(s.id()));
        UUID[] ids = new UUID[read.size()];
        for (int i = 0; i < ids.length; i++) {
            String code = codes.get(i);
            ids[i] = current.stream()
                    .map(SessionDto::id)
                    .filter(id -> id.toString().equals(code) && free.remove(id))
                    .findFirst()
                    .orElse(null);
        }
        for (int i = 0; i < ids.length; i++) {
            SessionDto s = read.get(i);
            if (ids[i] == null) {
                ids[i] = current.stream()
                        .filter(old -> free.contains(old.id()) && old.equals(withId(s, old.id())))
                        .map(SessionDto::id)
                        .findFirst()
                        .orElseGet(UUID::randomUUID);
                free.remove(ids[i]);
            }
            read.set(i, withId(s, ids[i]));
        }
        return read;
    }

    private static SessionDto withId(SessionDto s, UUID id) {
        return new SessionDto(
                id,
                s.weekday(),
                s.time(),
                s.kind(),
                s.routineId(),
                s.runKind(),
                s.durationSeconds(),
                s.distanceMeters(),
                s.notes());
    }
}
