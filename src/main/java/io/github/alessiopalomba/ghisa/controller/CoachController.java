package io.github.alessiopalomba.ghisa.controller;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.model.ClaudeTask;
import io.github.alessiopalomba.ghisa.model.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.dto.BodyMeasurementDto;
import io.github.alessiopalomba.ghisa.model.dto.ChatReplyDto;
import io.github.alessiopalomba.ghisa.model.dto.ChatRequestDto;
import io.github.alessiopalomba.ghisa.model.dto.ClaudeAnswerDto;
import io.github.alessiopalomba.ghisa.model.dto.CoachDataDto;
import io.github.alessiopalomba.ghisa.model.dto.ExerciseTemplateDto;
import io.github.alessiopalomba.ghisa.model.dto.InjuryAdviceDto;
import io.github.alessiopalomba.ghisa.model.dto.InjuryDto;
import io.github.alessiopalomba.ghisa.model.dto.OwnRoutineDto;
import io.github.alessiopalomba.ghisa.model.dto.PlanProposalDto;
import io.github.alessiopalomba.ghisa.model.dto.PlanProposalRequestDto;
import io.github.alessiopalomba.ghisa.model.dto.PrincipleDto;
import io.github.alessiopalomba.ghisa.model.dto.ProgramProposalDto;
import io.github.alessiopalomba.ghisa.model.dto.ProgramProposalRequestDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineProposalDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineProposalRequestDto;
import io.github.alessiopalomba.ghisa.model.dto.StepAdviceDto;
import io.github.alessiopalomba.ghisa.model.dto.StepAdviceRequestDto;
import io.github.alessiopalomba.ghisa.service.ChatContextService;
import io.github.alessiopalomba.ghisa.service.CoachNoteService;
import io.github.alessiopalomba.ghisa.service.CoachPromptService;
import io.github.alessiopalomba.ghisa.service.ConversationService;
import io.github.alessiopalomba.ghisa.service.DayTimeService;
import io.github.alessiopalomba.ghisa.service.FoodDiaryService;
import io.github.alessiopalomba.ghisa.service.InjuryAdviceParser;
import io.github.alessiopalomba.ghisa.service.InjuryService;
import io.github.alessiopalomba.ghisa.service.KnowledgeService;
import io.github.alessiopalomba.ghisa.service.NoteProposal;
import io.github.alessiopalomba.ghisa.service.NutritionGoalService;
import io.github.alessiopalomba.ghisa.service.OwnRoutineService;
import io.github.alessiopalomba.ghisa.service.OwnRoutineViews;
import io.github.alessiopalomba.ghisa.service.PlanProposalParser;
import io.github.alessiopalomba.ghisa.service.PlanService;
import io.github.alessiopalomba.ghisa.service.ProfileService;
import io.github.alessiopalomba.ghisa.service.ProgramProposalParser;
import io.github.alessiopalomba.ghisa.service.RoutineProposalParser;
import io.github.alessiopalomba.ghisa.service.StepAdviceParser;
import io.github.alessiopalomba.ghisa.service.StoredDataService;
import io.github.alessiopalomba.ghisa.service.SupplementIntakeService;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * The coach (ADR 0017): chat and injury advice, answered by Claude Code on this machine from a text that this app
 * writes. Claude never reads the database or any file, and an answer is only shown, never acted on.
 */
@RestController
@RequestMapping("/api")
public class CoachController {

    private final ExerciseCatalog catalog;
    private final WeekData week;
    private final DayTimeService dayTimes;
    private final KnowledgeService knowledge;
    private final StoredDataService storedData;
    private final HevyStoredDataReader reader;
    private final AllWorkouts allWorkouts;
    private final InjuryService injuries;
    private final PlanService plans;
    private final ProfileService profiles;
    private final CoachNoteService notes;
    private final ConversationService conversations;
    private final ChatContextService contextService;
    private final CoachPromptService prompts;
    private final ClaudeCodeApiController claude;
    private final AdviceMemo advices;
    private final Clock clock;
    private final ZoneId zone;
    private final OwnRoutineService ownRoutines;
    private final SupplementIntakeService supplementIntakes;
    private final NutritionGoalService nutritionGoals;
    private final FoodDiaryService foodDiary;

    public CoachController(
            StoredDataService storedData,
            HevyStoredDataReader reader,
            AllWorkouts allWorkouts,
            InjuryService injuries,
            PlanService plans,
            ProfileService profiles,
            CoachNoteService notes,
            ConversationService conversations,
            ChatContextService contextService,
            CoachPromptService prompts,
            ClaudeCodeApiController claude,
            AdviceMemo advices,
            Clock clock,
            GhisaProperties properties,
            OwnRoutineService ownRoutines,
            NutritionGoalService nutritionGoals,
            FoodDiaryService foodDiary,
            SupplementIntakeService supplementIntakes,
            ExerciseCatalog catalog,
            WeekData week,
            DayTimeService dayTimes,
            KnowledgeService knowledge) {
        this.knowledge = knowledge;
        this.dayTimes = dayTimes;
        this.week = week;
        this.catalog = catalog;
        this.supplementIntakes = supplementIntakes;
        this.nutritionGoals = nutritionGoals;
        this.foodDiary = foodDiary;
        this.ownRoutines = ownRoutines;
        this.storedData = storedData;
        this.reader = reader;
        this.allWorkouts = allWorkouts;
        this.injuries = injuries;
        this.plans = plans;
        this.profiles = profiles;
        this.notes = notes;
        this.conversations = conversations;
        this.contextService = contextService;
        this.prompts = prompts;
        this.claude = claude;
        this.advices = advices;
        this.clock = clock;
        this.zone = properties.zone();
    }

    @PostMapping(path = "/chat", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ChatReplyDto chat(@RequestBody ChatRequestDto request) {
        String prompt = prompts.chatPrompt(contextService.context(data()), request.messages());
        ClaudeAnswerDto answer = claude.ask(ClaudeTask.CHAT, CoachPromptService.SYSTEM_PROMPT, prompt);
        NoteProposal reply = NoteProposal.from(answer.text());
        UUID conversation = conversations.save(
                request.conversationId(), request.messages().getLast().content().strip(), reply.text());
        return new ChatReplyDto(reply.text(), answer.costUsd(), reply.note(), conversation);
    }

    /** A short answer about one screen of the first interview. Nothing is saved, not even the conversation. */
    @PostMapping(path = "/interview/advice", consumes = MediaType.APPLICATION_JSON_VALUE)
    public StepAdviceDto step(@RequestBody StepAdviceRequestDto request) {
        String prompt = prompts.stepPrompt(
                contextService.context(data(), ClaudeTask.STEP_ADVICE), request, knowledge.about(request.step()));
        ClaudeAnswerDto answer = claude.ask(ClaudeTask.STEP_ADVICE, CoachPromptService.SYSTEM_PROMPT, prompt);
        return StepAdviceParser.parse(request.step(), answer.text(), answer.costUsd());
    }

    /** The fixed advice, for who does not have the coach: the same principles, each with its source. */
    @GetMapping("/coach/knowledge")
    public List<PrincipleDto> knowledge() {
        return knowledge.all();
    }

    /** The body is ignored but must be JSON ({@code {}}), like every write. */
    @PostMapping(path = "/injuries/{id}/advice", consumes = MediaType.APPLICATION_JSON_VALUE)
    public InjuryAdviceDto advice(@PathVariable UUID id) {
        InjuryDto injury = injuries.get(id);
        String prompt = prompts.advicePrompt(contextService.context(data(), ClaudeTask.INJURY_ADVICE), injury);
        return advices.get(id, prompt, () -> {
            ClaudeAnswerDto answer = claude.ask(ClaudeTask.INJURY_ADVICE, CoachPromptService.SYSTEM_PROMPT, prompt);
            return InjuryAdviceParser.parse(answer.text(), answer.costUsd());
        });
    }

    /** A draft routine from Claude. Nothing is saved: the user reads it, edits it and saves it through the routine endpoints. */
    @PostMapping(path = "/routine-proposals", consumes = MediaType.APPLICATION_JSON_VALUE)
    public RoutineProposalDto propose(@RequestBody RoutineProposalRequestDto request) {
        CoachDataDto data = data();
        ClaudeAnswerDto answer = claude.ask(
                ClaudeTask.ROUTINE,
                CoachPromptService.SYSTEM_PROMPT,
                prompts.proposalPrompt(contextService.context(data, ClaudeTask.ROUTINE), request.request()));
        return RoutineProposalParser.parse(answer.text(), templatesByTitle(data), answer.costUsd());
    }

    /** A draft program from Claude: one draft routine per training day. Nothing is saved (ADR 0020). */
    @PostMapping(path = "/program-proposals", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ProgramProposalDto proposeProgram(@RequestBody ProgramProposalRequestDto request) {
        CoachDataDto data = data();
        ClaudeAnswerDto answer = claude.ask(
                ClaudeTask.PROGRAM,
                CoachPromptService.SYSTEM_PROMPT,
                prompts.programPrompt(contextService.context(data, ClaudeTask.PROGRAM), request));
        return ProgramProposalParser.parse(answer.text(), templatesByTitle(data), answer.costUsd());
    }

    /** A draft yearly plan from Claude, as phases. Nothing is saved: the user confirms it through {@code /api/plans} (ADR 0020). */
    @PostMapping(path = "/plan-proposals", consumes = MediaType.APPLICATION_JSON_VALUE)
    public PlanProposalDto proposePlan(@RequestBody PlanProposalRequestDto request) {
        ClaudeAnswerDto answer = claude.ask(
                ClaudeTask.YEAR_PLAN,
                CoachPromptService.SYSTEM_PROMPT,
                prompts.planPrompt(contextService.context(data(), ClaudeTask.YEAR_PLAN), request));
        return PlanProposalParser.parse(answer.text(), answer.costUsd());
    }

    private static Map<String, ExerciseTemplateDto> templatesByTitle(CoachDataDto data) {
        Map<String, ExerciseTemplateDto> byTitle = new HashMap<>();
        data.templates().forEach(t -> byTitle.putIfAbsent(t.title().toLowerCase(Locale.ROOT), t));
        return byTitle;
    }

    private CoachDataDto data() {
        List<OwnRoutineDto> own = ownRoutines.list();
        List<BodyMeasurementDto> measurements =
                reader.bodyMeasurements(storedData.resourceJson(HevyResourceKind.BODY_MEASUREMENT));
        return new CoachDataDto(
                allWorkouts.byRoutine(),
                catalog.list(),
                OwnRoutineViews.details(own),
                OwnRoutineViews.loads(own),
                plans.active().orElse(null),
                measurements,
                injuries.list(),
                LocalDate.now(clock.withZone(zone)),
                profiles.get(),
                notes.list(),
                foodDiary.summary(nutritionGoals.view(measurements)),
                supplementIntakes.summary(),
                week.forCoach(),
                dayTimes.get());
    }
}
