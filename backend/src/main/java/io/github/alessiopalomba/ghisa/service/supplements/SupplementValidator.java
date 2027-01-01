package io.github.alessiopalomba.ghisa.service.supplements;

import static io.github.alessiopalomba.ghisa.service.history.WorkoutValidator.isText;
import static io.github.alessiopalomba.ghisa.service.history.WorkoutValidator.require;

import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementDto;

/** What the client may send about a supplement (ADR 0031). The messages carry no value the user sent. */
final class SupplementValidator {

    private SupplementValidator() {}

    static void validate(SupplementDto s) {
        require(isText(s.name()), "Nome: da 1 a 200 caratteri");
        require(s.catalogKey() == null || SupplementCatalog.knows(s.catalogKey()), "Voce di catalogo sconosciuta");
        require((s.doseAmount() == null) == (s.doseUnit() == null), "Dose: quantità e unità vanno insieme");
        require(
                s.doseAmount() == null || s.doseAmount() > 0 && s.doseAmount() <= 100_000,
                "Dose: maggiore di 0, al massimo 100000");
        require(isOptionalText(s.timing(), 200), "Quando: al massimo 200 caratteri");
        require(isOptionalText(s.notes(), 2000), "Note: al massimo 2000 caratteri");
    }

    private static boolean isOptionalText(String text, int max) {
        return text == null || text.isBlank() && text.length() <= max || isText(text, max);
    }
}
