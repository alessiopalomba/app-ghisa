package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.model.dto.ExerciseTemplateDto;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Finds the exercise the coach names: by title, by alias, or in Hevy's "Name (Equipment)" form. */
public final class ExerciseNames {

    private static final Pattern HEVY_FORM = Pattern.compile("([^()]+) \\(([^()]+)\\)");
    private static final String NO_EQUIPMENT = "bodyweight";

    private ExerciseNames() {}

    /**
     * The selectable exercises by every name they have. A title beats an alias, and the user's own exercise beats
     * Ghisa's of the same name.
     */
    public static Map<String, ExerciseTemplateDto> index(List<ExerciseTemplateDto> templates) {
        List<ExerciseTemplateDto> selectable =
                templates.stream().filter(ExerciseTemplateDto::selectable).toList();
        Map<String, ExerciseTemplateDto> index = new HashMap<>();
        selectable.stream().filter(ExerciseTemplateDto::custom).forEach(t -> index.putIfAbsent(key(t.title()), t));
        selectable.forEach(t -> index.putIfAbsent(key(t.title()), t));
        selectable.forEach(t -> t.aliases().forEach(alias -> index.putIfAbsent(key(alias), t)));
        return index;
    }

    /**
     * "Bench Press (Barbell)" is also looked up as "Barbell Bench Press". Never without its equipment, which would give
     * another exercise; {@code null} if unknown.
     */
    static ExerciseTemplateDto find(Map<String, ExerciseTemplateDto> index, String name) {
        ExerciseTemplateDto found = index.get(key(name));
        Matcher hevy = HEVY_FORM.matcher(key(name));
        if (found != null || !hevy.matches()) {
            return found;
        }
        String equipment = hevy.group(2);
        return index.get(equipment.equals(NO_EQUIPMENT) ? hevy.group(1) : equipment + " " + hevy.group(1));
    }

    private static String key(String name) {
        return name.strip().toLowerCase(Locale.ROOT);
    }
}
