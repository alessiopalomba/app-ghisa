package io.github.alessiopalomba.ghisa.controller.plan;

import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.dto.plan.PhaseRoutineRequestDto;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanDto;
import io.github.alessiopalomba.ghisa.model.dto.plan.PlanInputDto;
import io.github.alessiopalomba.ghisa.service.plan.PlanService;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The yearly plan (ADR 0020): our own data, kept in our database, never written to Hevy. */
@RestController
@RequestMapping("/api/plans")
public class PlanController {

    private final PlanService service;

    public PlanController(PlanService service) {
        this.service = service;
    }

    /** The plan being followed; 404 when the user has none yet. */
    @GetMapping("/active")
    public PlanDto active() {
        return service.active().orElseThrow(() -> new ResourceNotFoundException("No active plan"));
    }

    /** Makes a new plan; the one that was active ends and stays as history. */
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public PlanDto create(@RequestBody PlanInputDto input) {
        return service.create(input);
    }

    /** Deletes the plan and its phases; the routines stay. */
    /** «Rimanda di una settimana»: {@code weeks} is the length on screen, so a resend adds nothing. */
    @PostMapping("/{planId}/phases/{phaseId}/postpone")
    public PlanDto postpone(@PathVariable UUID planId, @PathVariable UUID phaseId, @RequestParam int weeks) {
        return service.postpone(planId, phaseId, weeks);
    }

    @DeleteMapping("/{planId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID planId) {
        service.delete(planId);
    }

    /** Remembers a routine just made for a phase. */
    @PostMapping(path = "/{planId}/phases/{phaseId}/routines", consumes = MediaType.APPLICATION_JSON_VALUE)
    public PlanDto addRoutine(
            @PathVariable UUID planId, @PathVariable UUID phaseId, @RequestBody PhaseRoutineRequestDto request) {
        return service.addRoutine(planId, phaseId, request.routineId());
    }
}
