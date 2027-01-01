package io.github.alessiopalomba.ghisa.model.today;

import io.github.alessiopalomba.ghisa.model.dto.today.DailyCheckDto;
import io.github.alessiopalomba.ghisa.model.dto.today.DailyCheckInputDto;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

/** The morning check of a day (table {@code daily_check}, ADR 0040). */
@Entity
@Table(name = "daily_check")
public class DailyCheck {

    @EmbeddedId
    private DailyCheckId id;

    private int sleep;
    private int energy;
    private int soreness;
    private String note;

    /** For JPA only. */
    protected DailyCheck() {}

    public DailyCheck(DailyCheckId id) {
        this.id = id;
    }

    /** The values are already validated. */
    public void apply(DailyCheckInputDto check) {
        sleep = check.sleep();
        energy = check.energy();
        soreness = check.soreness();
        note = check.note() == null || check.note().isBlank()
                ? null
                : check.note().strip();
    }

    public DailyCheckDto toDto() {
        Verdict.Judgement judgement = Verdict.of(sleep, energy, soreness);
        return new DailyCheckDto(id.date(), sleep, energy, soreness, note, judgement.verdict(), judgement.reason());
    }
}
