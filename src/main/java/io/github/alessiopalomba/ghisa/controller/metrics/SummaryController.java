package io.github.alessiopalomba.ghisa.controller.metrics;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.controller.exercises.ExerciseCatalog;
import io.github.alessiopalomba.ghisa.controller.history.AllWorkouts;
import io.github.alessiopalomba.ghisa.model.dto.metrics.SummaryDto;
import io.github.alessiopalomba.ghisa.service.metrics.SummaryService;
import io.github.alessiopalomba.ghisa.service.plan.PlanService;
import io.github.alessiopalomba.ghisa.service.profile.InjuryService;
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

    private final ExerciseCatalog catalog;
    private final AllWorkouts allWorkouts;
    private final InjuryService injuries;
    private final SummaryService summary;
    private final PlanService plans;
    private final Clock clock;
    private final ZoneId zone;

    public SummaryController(
            AllWorkouts allWorkouts,
            InjuryService injuries,
            SummaryService summary,
            PlanService plans,
            Clock clock,
            GhisaProperties properties,
            ExerciseCatalog catalog) {
        this.catalog = catalog;
        this.allWorkouts = allWorkouts;
        this.injuries = injuries;
        this.summary = summary;
        this.plans = plans;
        this.clock = clock;
        this.zone = properties.zone();
    }

    @GetMapping("/summary")
    public SummaryDto summary() {
        return summary.summary(
                allWorkouts.byRoutineInUse(),
                catalog.list(),
                injuries.list(),
                LocalDate.now(clock.withZone(zone)),
                plans.active().orElse(null));
    }
}
