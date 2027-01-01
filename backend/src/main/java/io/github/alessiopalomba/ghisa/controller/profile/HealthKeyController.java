package io.github.alessiopalomba.ghisa.controller.profile;

import io.github.alessiopalomba.ghisa.controller.week.WeekData;
import io.github.alessiopalomba.ghisa.model.dto.profile.HealthKeyDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.HealthSummaryDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.NewHealthKeyDto;
import io.github.alessiopalomba.ghisa.service.profile.HealthDayService;
import io.github.alessiopalomba.ghisa.service.profile.HealthKeyService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The web's side of Apple Health (ADR 0041), with the usual session: the access key itself cannot call this. */
@RestController
@RequestMapping("/api/health")
public class HealthKeyController {

    private final HealthKeyService keys;
    private final HealthDayService days;
    private final WeekData week;

    public HealthKeyController(HealthKeyService keys, HealthDayService days, WeekData week) {
        this.keys = keys;
        this.days = days;
        this.week = week;
    }

    @GetMapping("/key")
    public HealthKeyDto key() {
        return keys.status();
    }

    /** The body is ignored but must be JSON ({@code {}}), like every write. */
    @PostMapping(path = "/key", consumes = MediaType.APPLICATION_JSON_VALUE)
    public NewHealthKeyDto create() {
        return keys.create();
    }

    @DeleteMapping("/key")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revoke() {
        keys.revoke();
    }

    @GetMapping("/summary")
    public HealthSummaryDto summary() {
        return days.summary(week.today(week.zone(null)));
    }
}
