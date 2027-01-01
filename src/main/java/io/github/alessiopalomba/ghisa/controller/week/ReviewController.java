package io.github.alessiopalomba.ghisa.controller.week;

import io.github.alessiopalomba.ghisa.controller.coach.ClaudeCodeApiController;
import io.github.alessiopalomba.ghisa.controller.coach.CoachData;
import io.github.alessiopalomba.ghisa.model.coach.ClaudeTask;
import io.github.alessiopalomba.ghisa.model.dto.coach.ClaudeAnswerDto;
import io.github.alessiopalomba.ghisa.model.dto.coach.CoachDataDto;
import io.github.alessiopalomba.ghisa.model.dto.coach.CoachRequestDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.ReviewApplyDto;
import io.github.alessiopalomba.ghisa.model.dto.week.ReviewDto;
import io.github.alessiopalomba.ghisa.model.dto.week.ReviewStateDto;
import io.github.alessiopalomba.ghisa.service.coach.CoachPromptService;
import io.github.alessiopalomba.ghisa.service.coach.context.ChatContextService;
import io.github.alessiopalomba.ghisa.service.coach.parser.ReviewParser;
import io.github.alessiopalomba.ghisa.service.week.ReviewService;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The weekly review: the coach proposes one linked plan, «Applica tutto» writes it. */
@RestController
@RequestMapping("/api/coach/review")
public class ReviewController {

    private final CoachData coachData;
    private final WeekData week;
    private final ChatContextService contextService;
    private final CoachPromptService prompts;
    private final ClaudeCodeApiController claude;
    private final ReviewService reviews;

    public ReviewController(
            CoachData coachData,
            WeekData week,
            ChatContextService contextService,
            CoachPromptService prompts,
            ClaudeCodeApiController claude,
            ReviewService reviews) {
        this.coachData = coachData;
        this.week = week;
        this.contextService = contextService;
        this.prompts = prompts;
        this.claude = claude;
        this.reviews = reviews;
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public ReviewDto review(@RequestBody CoachRequestDto request, @RequestParam(required = false) String zone) {
        CoachDataDto data = coachData.get(week.zone(zone));
        var sessions = data.week().sessions();
        var morning = data.week().morning().exercises();
        String prompt = prompts.reviewPrompt(
                contextService.context(data, ClaudeTask.REVIEW),
                request.request(),
                ReviewParser.lastDays(data.week().agenda().items(), data.today()),
                sessions,
                morning);
        ClaudeAnswerDto answer = claude.ask(ClaudeTask.REVIEW, CoachPromptService.SYSTEM_PROMPT, prompt);
        return ReviewParser.parse(
                answer.text(),
                answer.costUsd(),
                sessions,
                morning,
                data.injuries(),
                data.week().runs(),
                data.today());
    }

    @PostMapping(path = "/apply", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ReviewStateDto apply(@RequestBody ReviewApplyDto request, @RequestParam(required = false) String zone) {
        return reviews.apply(request, week.today(week.zone(zone)));
    }
}
