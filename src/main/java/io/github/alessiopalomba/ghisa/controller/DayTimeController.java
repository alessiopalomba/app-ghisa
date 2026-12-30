package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.model.dto.DayTimesDto;
import io.github.alessiopalomba.ghisa.service.DayTimeService;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Wake-up and meal times (ADR 0034). */
@RestController
@RequestMapping("/api/day-times")
public class DayTimeController {

    private final DayTimeService service;

    public DayTimeController(DayTimeService service) {
        this.service = service;
    }

    @GetMapping
    public DayTimesDto get() {
        return service.get();
    }

    @PutMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public DayTimesDto save(@RequestBody byte[] body) {
        return service.save(NutritionRequest.body(body, DayTimesDto.class));
    }
}
