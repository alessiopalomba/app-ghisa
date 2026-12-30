package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.exception.ClaudeUnavailableException;
import io.github.alessiopalomba.ghisa.model.ClaudeTask;
import io.github.alessiopalomba.ghisa.model.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.MealSlot;
import io.github.alessiopalomba.ghisa.model.dto.MealCoachDto;
import io.github.alessiopalomba.ghisa.model.dto.MealCoachRequestDto;
import io.github.alessiopalomba.ghisa.model.dto.MealEatenDto;
import io.github.alessiopalomba.ghisa.model.dto.MealPrefsDto;
import io.github.alessiopalomba.ghisa.model.dto.MealPrefsViewDto;
import io.github.alessiopalomba.ghisa.model.dto.NutritionTargetsDto;
import io.github.alessiopalomba.ghisa.model.dto.SupplementDto;
import io.github.alessiopalomba.ghisa.service.MealCoachService;
import io.github.alessiopalomba.ghisa.service.MealPrompt;
import io.github.alessiopalomba.ghisa.service.NutritionGoalService;
import io.github.alessiopalomba.ghisa.service.StoredDataService;
import java.time.ZoneId;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The coach at meal times (ADR 0036): for the administrator only. Claude is asked from a POST, never from a GET. */
@RestController
@RequestMapping("/api/meal-coach")
public class MealCoachController {

    private final MealCoachService service;
    private final NutritionGoalService goals;
    private final StoredDataService storedData;
    private final HevyStoredDataReader reader;
    private final WeekData week;
    private final ClaudeCodeApiController claude;

    public MealCoachController(
            MealCoachService service,
            NutritionGoalService goals,
            StoredDataService storedData,
            HevyStoredDataReader reader,
            WeekData week,
            ClaudeCodeApiController claude) {
        this.service = service;
        this.goals = goals;
        this.storedData = storedData;
        this.reader = reader;
        this.week = week;
        this.claude = claude;
    }

    @PostMapping(path = "/now", consumes = MediaType.APPLICATION_JSON_VALUE)
    public MealCoachDto now(@RequestBody byte[] body, @RequestParam(required = false) String zone) {
        ZoneId at = week.zone(zone);
        NutritionTargetsDto targets = goals.view(
                        reader.bodyMeasurements(storedData.resourceJson(HevyResourceKind.BODY_MEASUREMENT)))
                .targets();
        MealCoachService.Turn turn = service.open(at, NutritionRequest.body(body, MealCoachRequestDto.class), targets);
        MealSlot slot = turn.call();
        if (slot == null) {
            return turn.view();
        }
        try {
            List<SupplementDto> offered = service.offered(slot);
            String prompt = service.prompt(slot, at, targets, week.agenda(at).items());
            String answer =
                    claude.ask(ClaudeTask.MEAL, MealPrompt.SYSTEM, prompt).text();
            service.answered(slot, service.read(answer, offered));
        } catch (ClaudeUnavailableException e) {
            service.failed(slot, e.getMessage());
        }
        return service.view(slot, targets);
    }

    /** The body is the dish with its values; answers nothing, the box is asked again. */
    @PostMapping(path = "/eaten", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eaten(@RequestBody byte[] body) {
        service.eaten(NutritionRequest.body(body, MealEatenDto.class));
    }

    @GetMapping("/preferences")
    public MealPrefsViewDto preferences() {
        return new MealPrefsViewDto(service.preferences().orElse(null));
    }

    @PutMapping(path = "/preferences", consumes = MediaType.APPLICATION_JSON_VALUE)
    public MealPrefsViewDto save(@RequestBody byte[] body) {
        return new MealPrefsViewDto(service.save(NutritionRequest.body(body, MealPrefsDto.class)));
    }
}
