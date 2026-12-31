package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.model.dto.PlanDto;
import io.github.alessiopalomba.ghisa.model.dto.PlanStartDto;
import io.github.alessiopalomba.ghisa.service.PlanStartService;
import org.springframework.http.MediaType;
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

    public PlanStartController(PlanStartService service, WeekData week) {
        this.service = service;
        this.week = week;
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public PlanDto start(@RequestParam(required = false) String zone, @RequestBody PlanStartDto request) {
        return service.start(request, week.today(week.zone(zone)));
    }
}
