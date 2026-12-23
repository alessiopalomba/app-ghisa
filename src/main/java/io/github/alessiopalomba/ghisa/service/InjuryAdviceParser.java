package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import io.github.alessiopalomba.ghisa.model.dto.InjuryAdviceDto;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Turns Claude's answer about an injury into {@link InjuryAdviceDto}, checking every field: Claude is asked for JSON,
 * but nothing it writes is trusted as is. The medical disclaimer is ours, never Claude's.
 */
public final class InjuryAdviceParser {

    public static final String DISCLAIMER = "Non è una valutazione medica: sono indicazioni generali di un assistente, non di un "
            + "medico. Fatti visitare da un medico o da un fisioterapista e dai la precedenza a quello che ti dicono loro.";

    static final Set<String> CAN_RESUME = Set.of("NOT_YET", "CAREFULLY", "YES");
    static final int MAX_DAYS = 730;
    static final int MAX_ITEMS = 8;
    static final int MAX_TEXT = 600;

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private InjuryAdviceParser() {
    }

    public static InjuryAdviceDto parse(String answer, double costUsd) {
        JsonNode root = read(answer);
        String canResume = root.path("canResume").asString("");
        String rationale = root.path("rationale").asString("").strip();
        JsonNode days = root.path("estimatedDays");
        boolean daysOk = days.isNull() || days.isMissingNode() || (days.isInt() && days.asInt() >= 1 && days.asInt() <= MAX_DAYS);
        if (!CAN_RESUME.contains(canResume) || rationale.isEmpty() || !daysOk) {
            throw new ClaudeUnavailableException("Claude ha dato una risposta incompleta: riprova.");
        }
        return new InjuryAdviceDto(days.isInt() ? days.asInt() : null, cut(rationale), canResume, strings(root.path("returnPlan")),
                strings(root.path("avoid")), strings(root.path("warnings")), DISCLAIMER, costUsd);
    }

    private static JsonNode read(String answer) {
        int start = answer.indexOf('{');
        int end = answer.lastIndexOf('}');
        if (start < 0 || end < start) {
            throw new ClaudeUnavailableException("Claude non ha risposto nel formato atteso: riprova.");
        }
        try {
            return JSON.readTree(answer.substring(start, end + 1));
        } catch (JacksonException e) {
            throw new ClaudeUnavailableException("Claude non ha risposto nel formato atteso: riprova.");
        }
    }

    private static List<String> strings(JsonNode node) {
        List<String> items = new ArrayList<>();
        if (node.isArray()) {
            for (JsonNode item : node) {
                if (item.isString() && !item.asString().isBlank() && items.size() < MAX_ITEMS) {
                    items.add(cut(item.asString().strip()));
                }
            }
        }
        return items;
    }

    private static String cut(String text) {
        return text.length() <= MAX_TEXT ? text : text.substring(0, MAX_TEXT);
    }
}
