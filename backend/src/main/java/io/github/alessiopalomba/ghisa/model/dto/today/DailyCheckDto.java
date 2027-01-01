package io.github.alessiopalomba.ghisa.model.dto.today;

import io.github.alessiopalomba.ghisa.model.today.Verdict;
import java.time.LocalDate;
import org.jspecify.annotations.Nullable;

/** A morning check with what the fixed rules make of it (ADR 0040). */
public record DailyCheckDto(
        LocalDate date,
        int sleep,
        int energy,
        int soreness,
        @Nullable String note,
        Verdict verdict,
        String reason) {}
