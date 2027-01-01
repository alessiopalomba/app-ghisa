package io.github.alessiopalomba.ghisa.service.coach.parser;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.model.dto.week.MorningExerciseDto;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class MorningAdviceParserTests {

    @Test
    void dropsTheExercisesTheAppWouldNotSave() {
        var advice = MorningAdviceParser.parse(
                "{\"answer\": \"Ok.\", \"exercises\": ["
                        + "{\"name\": \"Plank\", \"sets\": 2, \"seconds\": 30, \"reps\": null},"
                        + "{\"name\": \"\", \"sets\": 2, \"reps\": 10},"
                        + "{\"name\": \"A\", \"sets\": 99, \"reps\": 10},"
                        + "{\"name\": \"B\", \"sets\": 2, \"reps\": 10, \"seconds\": 30},"
                        + "{\"name\": \"C\", \"sets\": 2}, \"nonsense\"]}",
                0);

        assertThat(advice.exercises()).containsExactly(new MorningExerciseDto("Plank", 2, null, 30));
    }

    @Test
    void keepsAtMostThirty() {
        String many = IntStream.range(0, 40)
                .mapToObj(i -> "{\"name\": \"E" + i + "\", \"sets\": 1, \"reps\": 5}")
                .collect(Collectors.joining(","));

        assertThat(MorningAdviceParser.parse("{\"answer\": \"Ok.\", \"exercises\": [" + many + "]}", 0)
                        .exercises())
                .hasSize(30);
    }
}
