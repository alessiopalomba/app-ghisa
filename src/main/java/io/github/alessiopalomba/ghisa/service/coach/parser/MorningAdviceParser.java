package io.github.alessiopalomba.ghisa.service.coach.parser;

import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.dto.week.MorningAdviceDto;
import io.github.alessiopalomba.ghisa.model.dto.week.MorningExerciseDto;
import io.github.alessiopalomba.ghisa.service.week.ScheduleValidator;
import java.util.List;
import tools.jackson.databind.JsonNode;

/** Checks Claude's draft of the morning routine: an exercise the app would not save is dropped. */
public final class MorningAdviceParser {

    private MorningAdviceParser() {}

    public static MorningAdviceDto parse(String text, double costUsd) {
        JsonNode root = ClaudeJson.object(text);
        return new MorningAdviceDto(CoachAnswer.of(root), exercises(root.path("exercises")), costUsd);
    }

    static List<MorningExerciseDto> exercises(JsonNode list) {
        return list.valueStream()
                .map(n -> new MorningExerciseDto(
                        n.path("name").asString("").strip(),
                        number(n, "sets"),
                        number(n, "reps"),
                        number(n, "seconds")))
                .filter(MorningAdviceParser::valid)
                .limit(ScheduleValidator.MAX_MORNING_EXERCISES)
                .toList();
    }

    private static Integer number(JsonNode node, String field) {
        JsonNode value = node.path(field);
        return value.isInt() ? value.asInt() : null;
    }

    /** The same rules as saving by hand. */
    private static boolean valid(MorningExerciseDto exercise) {
        try {
            ScheduleValidator.morning(List.of(exercise));
            return true;
        } catch (InvalidRequestException e) {
            return false;
        }
    }
}
