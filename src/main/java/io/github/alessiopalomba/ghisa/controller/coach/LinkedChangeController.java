package io.github.alessiopalomba.ghisa.controller.coach;

import io.github.alessiopalomba.ghisa.controller.exercises.ExerciseCatalog;
import io.github.alessiopalomba.ghisa.controller.profile.Measurements;
import io.github.alessiopalomba.ghisa.controller.week.WeekData;
import io.github.alessiopalomba.ghisa.model.dto.coach.LinkedApplyDto;
import io.github.alessiopalomba.ghisa.model.dto.coach.LinkedRequestDto;
import io.github.alessiopalomba.ghisa.model.dto.coach.LinkedResultDto;
import io.github.alessiopalomba.ghisa.service.coach.LinkedChangeService;
import io.github.alessiopalomba.ghisa.service.nutrition.NutritionRequest;
import io.github.alessiopalomba.ghisa.service.routines.OwnRoutineService;
import io.github.alessiopalomba.ghisa.service.routines.OwnRoutineViews;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** "Cambia anche questo" (ADR 0035). Nothing leaves this application and Claude is never called from here. */
@RestController
@RequestMapping("/api/linked-changes")
public class LinkedChangeController {

    private final LinkedChangeService linked;
    private final OwnRoutineService ownRoutines;
    private final Measurements measurements;
    private final ExerciseCatalog catalog;
    private final WeekData week;

    public LinkedChangeController(
            LinkedChangeService linked,
            OwnRoutineService ownRoutines,
            Measurements measurements,
            ExerciseCatalog catalog,
            WeekData week) {
        this.linked = linked;
        this.ownRoutines = ownRoutines;
        this.measurements = measurements;
        this.catalog = catalog;
        this.week = week;
    }

    /** Writes nothing: what follows from a change the user has just saved. */
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public LinkedResultDto follow(@RequestBody byte[] body) {
        LinkedRequestDto change = NutritionRequest.body(body, LinkedRequestDto.class);
        return new LinkedResultDto(linked.follow(change, stored()), null);
    }

    @PostMapping(path = "/apply", consumes = MediaType.APPLICATION_JSON_VALUE)
    public LinkedResultDto apply(@RequestParam(required = false) String zone, @RequestBody byte[] body) {
        LinkedApplyDto request = NutritionRequest.body(body, LinkedApplyDto.class);
        if (request.change() == null) {
            throw new io.github.alessiopalomba.ghisa.exception.InvalidRequestException("change: manca");
        }
        return linked.apply(request, stored(), week.today(week.zone(zone)));
    }

    private LinkedChangeService.Stored stored() {
        return new LinkedChangeService.Stored(
                measurements.all(), OwnRoutineViews.details(ownRoutines.list()), catalog.list());
    }
}
