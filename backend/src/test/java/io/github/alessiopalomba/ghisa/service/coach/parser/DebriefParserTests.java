package io.github.alessiopalomba.ghisa.service.coach.parser;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import io.github.alessiopalomba.ghisa.model.dto.coach.DebriefDto;
import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementAdviceDto;
import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementSummaryDto;
import io.github.alessiopalomba.ghisa.model.supplements.DoseUnit;
import java.util.List;
import org.junit.jupiter.api.Test;

class DebriefParserTests {

    private static final List<SupplementSummaryDto> MINE = List.of(
            new SupplementSummaryDto("Creatina", 5.0, DoseUnit.G, 3, false),
            new SupplementSummaryDto("Vitamina D3", null, null, 0, false),
            new SupplementSummaryDto("Proteine", 30.0, DoseUnit.G, 7, false));

    private static DebriefDto parse(String supplements, String allergies) {
        return DebriefParser.parse(
                "{\"answer\": \"Bene.\", \"food\": \"Riso e pollo.\", \"supplements\": " + supplements + "}",
                0.01,
                MINE,
                allergies);
    }

    private static String item(String name, String advice) {
        return "{\"name\": \"" + name + "\", \"advice\": \"" + advice + "\"}";
    }

    @Test
    void keepsOnlyRegisteredSupplementsWithoutADose() {
        DebriefDto debrief = parse(
                "["
                        + String.join(
                                ",",
                                item("creatina", "Prendila col pasto."),
                                item("Creatina", "Di nuovo."),
                                item("Caffeina", "Prima di allenarti."),
                                item("Proteine", "Prendine 40 g."),
                                item("Vitamina D3", "La vitamina d3 va bene a colazione."),
                                item("Proteine", ""))
                        + "]",
                null);

        assertThat(debrief.supplements())
                .containsExactly(
                        new SupplementAdviceDto("Creatina", "Prendila col pasto."),
                        new SupplementAdviceDto("Vitamina D3", "La vitamina d3 va bene a colazione."));
        assertThat(debrief.food()).isEqualTo("Riso e pollo.");
    }

    @Test
    void withAllergiesTheFoodAlwaysCarriesTheLineOfTheApp() {
        assertThat(parse("[]", "arachidi").food()).isEqualTo("Riso e pollo. " + DebriefParser.CHECK_INGREDIENTS);
        assertThat(parse("[]", " ").food()).isEqualTo("Riso e pollo.");
    }

    @Test
    void refusesAnIncompleteAnswer() {
        assertThatThrownBy(() -> DebriefParser.parse("{\"answer\": \"Bene.\"}", 0, MINE, null))
                .isInstanceOf(ClaudeUnavailableException.class);
    }
}
