package io.github.alessiopalomba.ghisa.service.metrics;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/** Number and date wording of the summary signals, in Italian like the rest of what the user reads. */
final class SignalText {

    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ITALIAN);

    private SignalText() {}

    /** 117.17 -> "117,2 kg"; 90.0 -> "90 kg". */
    static String kg(double value) {
        double rounded = Math.round(value * 10) / 10.0;
        return (rounded == Math.rint(rounded)
                        ? String.valueOf((long) rounded)
                        : String.valueOf(rounded).replace('.', ','))
                + " kg";
    }

    static String day(LocalDate date) {
        return DAY.format(date);
    }
}
