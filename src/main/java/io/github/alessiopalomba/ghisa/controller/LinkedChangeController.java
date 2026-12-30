package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.model.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.dto.LinkedApplyDto;
import io.github.alessiopalomba.ghisa.model.dto.LinkedRequestDto;
import io.github.alessiopalomba.ghisa.model.dto.LinkedResultDto;
import io.github.alessiopalomba.ghisa.service.LinkedChangeService;
import io.github.alessiopalomba.ghisa.service.OwnRoutineService;
import io.github.alessiopalomba.ghisa.service.OwnRoutineUnion;
import io.github.alessiopalomba.ghisa.service.StoredDataService;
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
    private final StoredDataService storedData;
    private final HevyStoredDataReader reader;
    private final ExerciseCatalog catalog;
    private final WeekData week;

    public LinkedChangeController(
            LinkedChangeService linked,
            OwnRoutineService ownRoutines,
            StoredDataService storedData,
            HevyStoredDataReader reader,
            ExerciseCatalog catalog,
            WeekData week) {
        this.linked = linked;
        this.ownRoutines = ownRoutines;
        this.storedData = storedData;
        this.reader = reader;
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
                reader.bodyMeasurements(storedData.resourceJson(HevyResourceKind.BODY_MEASUREMENT)),
                OwnRoutineUnion.details(
                        ownRoutines.list(), reader.routines(storedData.resourceJson(HevyResourceKind.ROUTINE))),
                catalog.list());
    }
}
