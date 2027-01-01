package io.github.alessiopalomba.ghisa.service.coach.parser;

import io.github.alessiopalomba.ghisa.model.dto.today.DailyCheckDto;
import io.github.alessiopalomba.ghisa.model.dto.today.TodayActionDto;
import io.github.alessiopalomba.ghisa.model.dto.today.TodayAdviceDto;
import io.github.alessiopalomba.ghisa.model.dto.week.AgendaItemDto;
import io.github.alessiopalomba.ghisa.model.today.TodayActionKind;
import io.github.alessiopalomba.ghisa.model.today.Verdict;
import io.github.alessiopalomba.ghisa.model.week.AgendaStatus;
import io.github.alessiopalomba.ghisa.model.week.SessionKind;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import tools.jackson.databind.JsonNode;

/**
 * Checks Claude's look at today and holds it inside limits written in code (ADR 0040): never less prudent than the
 * fixed rules, and only changes the skip and move endpoints would take, for what is still planned today. Anything else
 * is dropped.
 */
public final class TodayAdviceParser {

    public static final int MOVE_DAYS = 7;

    private TodayAdviceParser() {}

    /** The sessions of today still to be done. */
    public static List<AgendaItemDto> pending(List<AgendaItemDto> items, LocalDate today) {
        return items.stream()
                .filter(i -> i.date().equals(today)
                        && i.status() == AgendaStatus.PENDING
                        && i.session().kind() != SessionKind.REST)
                .toList();
    }

    public static TodayAdviceDto parse(
            String text, double costUsd, List<DailyCheckDto> checks, List<AgendaItemDto> items, LocalDate today) {
        JsonNode root = ClaudeJson.object(text);
        String answer = CoachAnswer.of(root);
        Verdict rules = checks.stream()
                .filter(c -> c.date().equals(today))
                .map(DailyCheckDto::verdict)
                .findFirst()
                .orElse(Verdict.NORMAL);
        Optional<Verdict> asked = of(Verdict.values(), root.path("verdict"));
        Verdict verdict = asked.filter(v -> v.compareTo(rules) > 0).orElse(rules);
        if (asked.isPresent() && asked.get().compareTo(rules) < 0) {
            // The text was written before the rules: say so, or it would contradict the verdict.
            answer += " (Per il tuo check di oggi l'app consiglia più prudenza di quanto leggi qui.)";
        }
        List<TodayActionDto> actions = new ArrayList<>();
        List<AgendaItemDto> open = new ArrayList<>(pending(items, today));
        for (JsonNode node : root.path("actions")) {
            String id = node.path("sessionId").asString("");
            open.stream()
                    .filter(i -> i.session().id().toString().equals(id))
                    .findFirst()
                    .flatMap(item -> action(node, item, items, today))
                    .ifPresent(action -> {
                        actions.add(action);
                        // One change for each session.
                        open.removeIf(i -> i.session().id().equals(action.sessionId()));
                    });
        }
        return new TodayAdviceDto(answer, verdict, actions, costUsd);
    }

    private static Optional<TodayActionDto> action(
            JsonNode node, AgendaItemDto item, List<AgendaItemDto> items, LocalDate today) {
        Optional<TodayActionKind> kind = of(TodayActionKind.values(), node.path("action"));
        if (kind.isEmpty()) {
            return Optional.empty();
        }
        if (kind.get() == TodayActionKind.SKIP) {
            return Optional.of(new TodayActionDto(item.session().id(), item.date(), TodayActionKind.SKIP, null));
        }
        // A make-up session and the morning routine are not moved.
        if (item.recovery() || item.session().kind() == SessionKind.MORNING) {
            return Optional.empty();
        }
        LocalDate from = item.movedFrom() == null ? item.date() : item.movedFrom();
        LocalDate to;
        try {
            to = LocalDate.parse(node.path("to").asString(""));
        } catch (DateTimeParseException e) {
            return Optional.empty();
        }
        boolean allowed = to.isAfter(today)
                && !to.isAfter(today.plusDays(MOVE_DAYS))
                && Math.abs(ChronoUnit.DAYS.between(from, to)) <= MOVE_DAYS
                && items.stream()
                        .noneMatch(i -> i.date().equals(to)
                                && i.session().id().equals(item.session().id()));
        return allowed
                ? Optional.of(new TodayActionDto(item.session().id(), from, TodayActionKind.MOVE, to))
                : Optional.empty();
    }

    private static <E extends Enum<E>> Optional<E> of(E[] values, JsonNode node) {
        String name = node.asString("");
        return Arrays.stream(values)
                .filter(v -> v.name().equalsIgnoreCase(name))
                .findFirst();
    }
}
