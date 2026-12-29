package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.model.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.dto.SummaryDto;
import io.github.alessiopalomba.ghisa.service.InjuryService;
import io.github.alessiopalomba.ghisa.service.PlanService;
import io.github.alessiopalomba.ghisa.service.StoredDataService;
import io.github.alessiopalomba.ghisa.service.SummaryService;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The entry summary (ADR 0017): signals computed from the stored workouts and the injuries. Never calls Hevy. */
@RestController
@RequestMapping("/api")
public class SummaryController {

    private final StoredDataService storedData;
    private final HevyStoredDataReader reader;
    private final AllWorkouts allWorkouts;
    private final InjuryService injuries;
    private final SummaryService summary;
    private final PlanService plans;
    private final Clock clock;
    private final ZoneId zone;

    public SummaryController(StoredDataService storedData, HevyStoredDataReader reader, AllWorkouts allWorkouts, InjuryService injuries,
            SummaryService summary, PlanService plans, Clock clock, GhisaProperties properties) {
        this.storedData = storedData;
        this.reader = reader;
        this.allWorkouts = allWorkouts;
        this.injuries = injuries;
        this.summary = summary;
        this.plans = plans;
        this.clock = clock;
        this.zone = properties.zone();
    }

    @GetMapping("/summary")
    public SummaryDto summary() {
        return summary.summary(allWorkouts.byRoutine(),
                reader.exerciseTemplates(storedData.resourceJson(HevyResourceKind.EXERCISE_TEMPLATE)),
                injuries.list(), LocalDate.now(clock.withZone(zone)), plans.active().orElse(null));
    }
}