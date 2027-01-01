package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.model.dto.AgendaItemDto;
import io.github.alessiopalomba.ghisa.model.dto.InjuryDto;
import io.github.alessiopalomba.ghisa.model.dto.MorningExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.ReviewDto;
import io.github.alessiopalomba.ghisa.model.dto.RunDto;
import io.github.alessiopalomba.ghisa.model.dto.SessionDto;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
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

        List<MorningExerciseDto> exercises = MorningAdviceParser.exercises(root.path("morning"));
        return new ReviewDto(
                answer, schedule, exercises.isEmpty() || exercises.equals(morning) ? null : exercises, costUsd);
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
