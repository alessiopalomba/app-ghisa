package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import io.github.alessiopalomba.ghisa.model.dto.MealDishDto;
import io.github.alessiopalomba.ghisa.model.dto.MealIngredientDto;
import io.github.alessiopalomba.ghisa.model.dto.MealSuggestionDto;
import io.github.alessiopalomba.ghisa.model.dto.SupplementDto;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Stream;
import tools.jackson.databind.JsonNode;

/**
 * Reads the answer of Claude for a meal. Anything out of shape or naming an allergen is refused whole. Supplements
 * come back as numbers of the list that was sent: nothing else can be suggested, and no dose can change.
 */
final class MealResponseParser {

    private MealResponseParser() {}

    static MealSuggestionDto parse(String answer, List<SupplementDto> offered, String allergies) {
        JsonNode root = ClaudeJson.object(answer);
        MealDishDto main = dish(root.path("main"));
        MealDishDto quick = dish(root.path("quick"));
        List<String> texts =
                Stream.of(main, quick).flatMap(MealCoachService::texts).toList();
        if (MealAllergens.found(allergies, texts)) {
            throw new ClaudeUnavailableException(
                    "La proposta conteneva un tuo allergene ed è stata scartata: chiedine un'altra.");
        }
        List<UUID> supplements = new ArrayList<>();
        for (JsonNode number : root.path("supplements")) {
            int n = number.asInt(0);
            if (number.isIntegralNumber() && n >= 1 && n <= offered.size()) {
                supplements.add(offered.get(n - 1).id());
            }
        }
        return new MealSuggestionDto(
                main, quick, supplements.stream().distinct().toList());
    }

    private static MealDishDto dish(JsonNode node) {
        List<MealIngredientDto> ingredients = new ArrayList<>();
        for (JsonNode i : node.path("ingredients")) {
            ingredients.add(new MealIngredientDto(text(i.path("name"), 100), number(i.path("grams"), 0.1, 1500)));
        }
        List<String> steps = new ArrayList<>();
        node.path("steps").forEach(s -> steps.add(text(s, 300)));
        require(!ingredients.isEmpty() && ingredients.size() <= 15 && !steps.isEmpty() && steps.size() <= 5);
        return new MealDishDto(
                text(node.path("name"), 120),
                ingredients,
                steps,
                number(node.path("kcal"), 0, 3000),
                number(node.path("protein"), 0, 300),
                number(node.path("carbs"), 0, 500),
                number(node.path("fat"), 0, 300));
    }

    private static String text(JsonNode node, int max) {
        String text =
                Objects.toString(node.isString() ? node.asString() : null, "").strip();
        require(!text.isEmpty() && text.indexOf('\0') < 0);
        return ClaudeJson.cut(text, max);
    }

    private static double number(JsonNode node, double min, double max) {
        require(node.isNumber() && node.asDouble() >= min && node.asDouble() <= max);
        return node.asDouble();
    }

    private static void require(boolean ok) {
        if (!ok) {
            throw new ClaudeUnavailableException("Claude non ha risposto nel formato atteso: riprova.");
        }
    }
}
