package io.github.alessiopalomba.ghisa.service.coach.parser;

import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import io.github.alessiopalomba.ghisa.model.dto.coach.DebriefDto;
import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementAdviceDto;
import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementSummaryDto;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;
import tools.jackson.databind.JsonNode;

/**
 * Checks Claude's words after a workout: advice only on supplements the user has registered, never with a number (the
 * dose is the registered one), and with allergies in the profile a fixed line of the app about the food.
 */
public final class DebriefParser {

    static final String CHECK_INGREDIENTS = "Hai segnalato allergie: controlla gli ingredienti.";
    static final int ADVICE_CHARS = 300;
    // shortcut: a dose written in words passes; match them too if it ever shows up.
    private static final Pattern NUMBER = Pattern.compile("\\p{N}");

    private DebriefParser() {}

    public static DebriefDto parse(
            String text, double costUsd, List<SupplementSummaryDto> registered, String allergies) {
        JsonNode root = ClaudeJson.object(text);
        String answer = CoachAnswer.of(root);
        String food = root.path("food").asString("").strip();
        if (food.isEmpty()) {
            throw new ClaudeUnavailableException("Il coach ha dato una risposta incompleta: riprova.");
        }
        food = ClaudeJson.cut(food, CoachAnswer.MAX_CHARS);
        if (allergies != null && !allergies.isBlank()) {
            food += " " + CHECK_INGREDIENTS;
        }
        List<SupplementAdviceDto> supplements = new ArrayList<>();
        List<String> left = new ArrayList<>(
                registered.stream().map(SupplementSummaryDto::name).toList());
        for (JsonNode node : root.path("supplements")) {
            String asked = node.path("name").asString("").strip();
            String advice = node.path("advice").asString("").strip();
            left.stream()
                    .filter(name -> name.equalsIgnoreCase(asked))
                    .findFirst()
                    // A name may carry a number (vitamin D3): that one is not a dose.
                    .filter(name -> !advice.isEmpty()
                            && !NUMBER.matcher(Pattern.compile(Pattern.quote(name), Pattern.CASE_INSENSITIVE)
                                            .matcher(advice)
                                            .replaceAll(""))
                                    .find())
                    .ifPresent(name -> {
                        supplements.add(new SupplementAdviceDto(name, ClaudeJson.cut(advice, ADVICE_CHARS)));
                        left.remove(name);
                    });
        }
        return new DebriefDto(answer, food, supplements, costUsd);
    }
}
