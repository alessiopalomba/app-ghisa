package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import io.github.alessiopalomba.ghisa.model.InterviewStep;
import io.github.alessiopalomba.ghisa.model.dto.StepAdviceDto;
import io.github.alessiopalomba.ghisa.model.dto.StepSuggestionDto;
import java.util.List;
import tools.jackson.databind.JsonNode;

/** Checks Claude's answer about an interview screen: a suggestion outside what that screen offers is dropped. */
public final class StepAdviceParser {

    /** No weight loss goal is ever suggested: that is the user's own choice. */
    static final List<String> GOALS = List.of("Più forza", "Più massa", "Stare in forma");

    static final int MIN_MINUTES = 20;
    static final int MAX_MINUTES = 120;
    static final int MAX_ANSWER = 700;

    private StepAdviceParser() {}

    public static StepAdviceDto parse(InterviewStep step, String text, double costUsd) {
        JsonNode root = ClaudeJson.object(text);
        String answer = root.path("answer").asString("").strip();
        if (answer.isEmpty()) {
            throw new ClaudeUnavailableException("Claude ha dato una risposta incompleta: riprova.");
        }
        return new StepAdviceDto(
                ClaudeJson.cut(answer, MAX_ANSWER), suggestion(step, root.path("suggestion")), costUsd);
    }

    private static StepSuggestionDto suggestion(InterviewStep step, JsonNode node) {
        List<String> goals = step == InterviewStep.GOAL
                ? GOALS.stream()
                        .filter(g -> node.path("goals").valueStream().anyMatch(n -> g.equals(n.asString(""))))
                        .toList()
                : List.of();
        List<Integer> weekdays = step == InterviewStep.DAYS
                ? node.path("weekdays")
                        .valueStream()
                        .filter(n -> n.isInt() && n.asInt() >= 1 && n.asInt() <= 7)
                        .map(JsonNode::asInt)
                        .distinct()
                        .sorted()
                        .toList()
                : List.of();
        String time = node.path("time").asString("");
        String at = step == InterviewStep.DAYS && time.matches("([01]\\d|2[0-3]):[0-5]\\d") ? time : null;
        int asked = node.path("minutes").asInt(0);
        Integer minutes = step == InterviewStep.SESSION && asked >= MIN_MINUTES && asked <= MAX_MINUTES ? asked : null;
        return goals.isEmpty() && weekdays.isEmpty() && at == null && minutes == null
                ? null
                : new StepSuggestionDto(goals, weekdays, at, minutes);
    }
}
