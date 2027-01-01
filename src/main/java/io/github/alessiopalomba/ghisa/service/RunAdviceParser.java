package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.model.InjuryStatus;
import io.github.alessiopalomba.ghisa.model.RunKind;
import io.github.alessiopalomba.ghisa.model.dto.InjuryDto;
import io.github.alessiopalomba.ghisa.model.dto.RunAdviceDto;
import io.github.alessiopalomba.ghisa.model.dto.RunDto;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import java.util.function.Function;
import tools.jackson.databind.JsonNode;

/**
 * Checks Claude's draft run and holds it inside limits written in code: only an easy run while an injury is not
 * resolved, and no big jump over the longest recent run. The numbers are our own assumption, not from a source.
 */
public final class RunAdviceParser {

    static final int RECENT_DAYS = 28;
    static final double GROWTH = 1.2;
    static final int FLOOR_SECONDS = 30 * 60;
    static final double FLOOR_METERS = 5_000;

    private RunAdviceParser() {}

    public static RunAdviceDto parse(
            String text, double costUsd, List<InjuryDto> injuries, List<RunDto> runs, LocalDate today) {
        JsonNode root = ClaudeJson.object(text);
        String answer = CoachAnswer.of(root);
        if (root.path("rest").asBoolean(false)) {
            return new RunAdviceDto(answer, true, null, null, null, costUsd);
        }
        RunKind asked = Arrays.stream(RunKind.values())
                .filter(k -> k.name().equalsIgnoreCase(root.path("kind").asString("")))
                .findFirst()
                .orElse(null);
        boolean injured = injuries.stream().anyMatch(i -> i.status() != InjuryStatus.RESOLVED);
        // Also when no kind is given: the form would keep the one it had, intervals included.
        RunKind kind = injured ? RunKind.EASY : asked;

        List<RunDto> recent = runs.stream()
                .filter(r -> r.date().isAfter(today.minusDays(RECENT_DAYS)))
                .toList();
        int maxSeconds = (int) limit(FLOOR_SECONDS, longest(recent, RunDto::durationSeconds));
        double maxMeters = limit(FLOOR_METERS, longest(recent, RunDto::distanceMeters));
        double seconds = positive(root.path("durationSeconds"));
        double meters = positive(root.path("distanceMeters"));

        // The text was written before the limits: say so, or it would contradict the numbers.
        if (kind != asked || seconds > maxSeconds || meters > maxMeters) {
            answer += " (Per prudenza l'app ha ridotto la proposta rispetto a quello che leggi qui.)";
        }
        return new RunAdviceDto(
                answer,
                false,
                kind,
                seconds < 1 ? null : (int) Math.min(seconds, maxSeconds),
                meters < 1 ? null : Math.min(meters, maxMeters),
                costUsd);
    }

    /** The most a proposal may ask, given the longest recent run. */
    private static double limit(double floor, double longest) {
        return Math.max(floor, Math.round(GROWTH * longest));
    }

    private static double longest(List<RunDto> runs, Function<RunDto, Number> amount) {
        return runs.stream()
                .map(amount)
                .filter(Objects::nonNull)
                .mapToDouble(Number::doubleValue)
                .max()
                .orElse(0);
    }

    /** 0 for anything that is not a number; below 1 counts as none. */
    private static double positive(JsonNode node) {
        // With a default: a number too big for a double would otherwise throw.
        return node.isNumber() ? node.asDouble(0) : 0;
    }
}
