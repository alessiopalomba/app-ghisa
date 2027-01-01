package io.github.alessiopalomba.ghisa.controller.plan;

import io.github.alessiopalomba.ghisa.controller.exercises.KnownExercises;
import io.github.alessiopalomba.ghisa.controller.week.WeekData;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanDto;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanStartDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.StarterProgramDto;
import io.github.alessiopalomba.ghisa.service.plan.PlanStartService;
import io.github.alessiopalomba.ghisa.service.plan.StarterProgramService;
import java.util.UUID;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** From the plan to the calendar (ADR 0039): nothing is written before this. */
@RestController
@RequestMapping("/api/plan-start")
public class PlanStartController {

    private final PlanStartService service;
    private final WeekData week;

    private final KnownExercises known;
    private final StarterProgramService starter;

    public PlanStartController(
            PlanStartService service, WeekData week, KnownExercises known, StarterProgramService starter) {
        this.starter = starter;
        this.known = known;
        this.service = service;
        this.week = week;
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public PlanDto start(@RequestParam(required = false) String zone, @RequestBody PlanStartDto request) {
        known.requireOf(request.routines());
        return service.start(request, week.today(week.zone(zone)));
    }

    /** A draft for who has no coach: nothing saved. The body is ignored but must be JSON, like every write. */
    @PostMapping(path = "/starter", consumes = MediaType.APPLICATION_JSON_VALUE)
    public StarterProgramDto starter() {
        return starter.propose();
    }

    /** A change of phase confirmed: admin only, like passing on ({@code LoginSecurityConfig}). */
    @PostMapping(path = "/after/{phaseId}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public PlanDto startAfter(
            @PathVariable UUID phaseId,
            @RequestParam(required = false) String zone,
            @RequestBody PlanStartDto request) {
        known.requireOf(request.routines());
        return service.startAfter(phaseId, request, week.today(week.zone(zone)));
    }
}
