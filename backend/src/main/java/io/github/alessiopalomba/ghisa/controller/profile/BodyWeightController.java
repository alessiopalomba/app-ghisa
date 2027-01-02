package io.github.alessiopalomba.ghisa.controller.profile;

import io.github.alessiopalomba.ghisa.controller.week.WeekData;
import io.github.alessiopalomba.ghisa.model.dto.profile.BodyWeightInputDto;
import io.github.alessiopalomba.ghisa.service.profile.HealthDayService;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The weight typed in «Corpo», stored with the days the phone sends. JSON only, as for every write. */
@RestController
@RequestMapping("/api/body-weight")
public class BodyWeightController {

    private final HealthDayService days;
    private final WeekData week;

    public BodyWeightController(HealthDayService days, WeekData week) {
        this.days = days;
        this.week = week;
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void add(@RequestBody BodyWeightInputDto input, @RequestParam(required = false) @Nullable String zone) {
        days.weigh(input.weightKg(), week.today(week.zone(zone)));
    }
}
