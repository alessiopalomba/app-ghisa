package io.github.alessiopalomba.ghisa.service.coach.context;

import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementSummaryDto;
import java.math.BigDecimal;
import java.util.List;
import java.util.stream.Collectors;

/** Supplements as the coach reads them: one line each, none if the user takes nothing. */
final class SupplementSection {

    private SupplementSection() {}

    static String of(List<SupplementSummaryDto> supplements) {
        if (supplements.isEmpty()) {
            return "";
        }
        return "\n== INTEGRATORI (presi negli ultimi 7 giorni, oggi escluso)\n"
                + supplements.stream().map(SupplementSection::line).collect(Collectors.joining());
    }

    private static String line(SupplementSummaryDto s) {
        String dose = s.doseAmount() == null
                ? ""
                : " "
                        + BigDecimal.valueOf(s.doseAmount())
                                .stripTrailingZeros()
                                .toPlainString() + " " + s.doseUnit().label()
                        + " al giorno";
        return "- " + s.name() + dose + ": " + s.daysTaken() + "/7"
                + (s.aboveMaximum() ? ", dose oltre il massimo del catalogo" : "") + "\n";
    }
}
