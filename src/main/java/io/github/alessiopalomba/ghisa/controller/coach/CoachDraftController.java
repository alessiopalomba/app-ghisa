package io.github.alessiopalomba.ghisa.controller.coach;

import io.github.alessiopalomba.ghisa.controller.week.WeekData;
import io.github.alessiopalomba.ghisa.model.coach.ClaudeTask;
import io.github.alessiopalomba.ghisa.model.dto.coach.ClaudeAnswerDto;
import io.github.alessiopalomba.ghisa.model.dto.coach.CoachDataDto;
import io.github.alessiopalomba.ghisa.model.dto.coach.CoachRequestDto;
import io.github.alessiopalomba.ghisa.model.dto.coach.DebriefDto;
import io.github.alessiopalomba.ghisa.model.dto.today.TodayAdviceDto;
import io.github.alessiopalomba.ghisa.model.dto.week.MorningAdviceDto;
import io.github.alessiopalomba.ghisa.model.dto.week.RunAdviceDto;
import io.github.alessiopalomba.ghisa.service.coach.CoachPromptService;
import io.github.alessiopalomba.ghisa.service.coach.context.ChatContextService;
import io.github.alessiopalomba.ghisa.service.coach.parser.DebriefParser;
import io.github.alessiopalomba.ghisa.service.coach.parser.MorningAdviceParser;
import io.github.alessiopalomba.ghisa.service.coach.parser.RunAdviceParser;
import io.github.alessiopalomba.ghisa.service.coach.parser.TodayAdviceParser;
import io.github.alessiopalomba.ghisa.service.metrics.WorkoutComparison;
import java.time.ZoneId;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Drafts and short looks from the coach: nothing is saved here, the user confirms any change. */
@RestController
@RequestMapping("/api/coach")
public class CoachDraftController {

    private final CoachData coachData;
    private final WeekData week;
    private final ChatContextService contextService;
    private final CoachPromptService prompts;
    private final ClaudeCodeApiController claude;

    public CoachDraftController(
            CoachData coachData,
            WeekData week,
            ChatContextService contextService,
            CoachPromptService prompts,
            ClaudeCodeApiController claude) {
        this.coachData = coachData;
        this.week = week;
        this.contextService = contextService;
        this.prompts = prompts;
        this.claude = claude;
    }

    @PostMapping(path = "/morning", consumes = MediaType.APPLICATION_JSON_VALUE)
    public MorningAdviceDto morning(@RequestBody CoachRequestDto request) {
        String prompt =
                prompts.morningPrompt(contextService.context(coachData.get(), ClaudeTask.MORNING), request.request());
        ClaudeAnswerDto answer = claude.ask(ClaudeTask.MORNING, CoachPromptService.SYSTEM_PROMPT, prompt);
        return MorningAdviceParser.parse(answer.text(), answer.costUsd());
    }

    @PostMapping(path = "/run", consumes = MediaType.APPLICATION_JSON_VALUE)
    public RunAdviceDto run(@RequestBody CoachRequestDto request, @RequestParam(required = false) String zone) {
        ZoneId at = week.zone(zone);
        CoachDataDto data = coachData.get(at);
        String prompt = prompts.runPrompt(contextService.context(data, ClaudeTask.RUN), request.request());
        ClaudeAnswerDto answer = claude.ask(ClaudeTask.RUN, CoachPromptService.SYSTEM_PROMPT, prompt);
        return RunAdviceParser.parse(
                answer.text(), answer.costUsd(), data.injuries(), data.week().runs(), data.today());
    }

    @PostMapping(path = "/debrief/{workoutId}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public DebriefDto debrief(
            @PathVariable String workoutId,
            @RequestBody CoachRequestDto request,
            @RequestParam(required = false) String zone) {
        ZoneId at = week.zone(zone);
        CoachDataDto data = coachData.get(at);
        String comparison = WorkoutComparison.of(data.workouts(), workoutId, at);
        String allergies = data.profile().allergies();
        String prompt = prompts.debriefPrompt(
                contextService.context(data, ClaudeTask.DEBRIEF),
                request.request(),
                comparison,
                data.supplements(),
                allergies);
        ClaudeAnswerDto answer = claude.ask(ClaudeTask.DEBRIEF, CoachPromptService.SYSTEM_PROMPT, prompt);
        return DebriefParser.parse(answer.text(), answer.costUsd(), data.supplements(), allergies);
    }

    @PostMapping(path = "/today", consumes = MediaType.APPLICATION_JSON_VALUE)
    public TodayAdviceDto today(@RequestBody CoachRequestDto request, @RequestParam(required = false) String zone) {
        CoachDataDto data = coachData.get(week.zone(zone));
        var items = data.week().agenda().items();
        String prompt = prompts.todayPrompt(
                contextService.context(data, ClaudeTask.TODAY),
                request.request(),
                TodayAdviceParser.pending(items, data.today()));
        ClaudeAnswerDto answer = claude.ask(ClaudeTask.TODAY, CoachPromptService.SYSTEM_PROMPT, prompt);
        return TodayAdviceParser.parse(
                answer.text(), answer.costUsd(), data.week().checks(), items, data.today());
    }
}
