package io.github.alessiopalomba.ghisa.controller.supplements;

import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementDayDto;
import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementDto;
import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementExportDto;
import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementInfoDto;
import io.github.alessiopalomba.ghisa.service.nutrition.NutritionRequest;
import io.github.alessiopalomba.ghisa.service.supplements.SupplementCatalog;
import io.github.alessiopalomba.ghisa.service.supplements.SupplementIntakeService;
import io.github.alessiopalomba.ghisa.service.supplements.SupplementService;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Supplements, daily checklist, catalog and export (ADR 0031). Nothing leaves this application. */
@RestController
@RequestMapping("/api/supplements")
public class SupplementController {

    private final SupplementService supplements;
    private final SupplementIntakeService intakes;

    public SupplementController(SupplementService supplements, SupplementIntakeService intakes) {
        this.supplements = supplements;
        this.intakes = intakes;
    }

    @GetMapping
    public List<SupplementDto> all() {
        return supplements.all();
    }

    @GetMapping("/catalog")
    public List<SupplementInfoDto> catalog() {
        return SupplementCatalog.ENTRIES;
    }

    @GetMapping("/export")
    public SupplementExportDto export() {
        return new SupplementExportDto(supplements.all(), intakes.all());
    }

    @GetMapping("/{id}")
    public SupplementDto get(@PathVariable UUID id) {
        return supplements.get(id);
    }

    @PutMapping(path = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public SupplementDto save(@PathVariable UUID id, @RequestBody byte[] body) {
        return supplements.save(id, NutritionRequest.body(body, SupplementDto.class));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        supplements.delete(id);
    }

    @GetMapping("/days/{date}")
    public SupplementDayDto day(@PathVariable String date) {
        return intakes.day(NutritionRequest.date(date));
    }

    /** The body is ignored but must be JSON ({@code {}}), like every write. */
    @PutMapping(path = "/days/{date}/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public SupplementDayDto take(@PathVariable String date, @PathVariable UUID id) {
        LocalDate day = NutritionRequest.date(date);
        intakes.take(day, id);
        return intakes.day(day);
    }

    @DeleteMapping("/days/{date}/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void untake(@PathVariable String date, @PathVariable UUID id) {
        intakes.untake(NutritionRequest.date(date), id);
    }
}
