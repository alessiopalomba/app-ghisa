package io.github.alessiopalomba.ghisa.service;

import static io.github.alessiopalomba.ghisa.service.WorkoutValidator.require;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.MealCoachState;
import io.github.alessiopalomba.ghisa.model.MealSlot;
import io.github.alessiopalomba.ghisa.model.MealSuggestionRow;
import io.github.alessiopalomba.ghisa.model.MealType;
import io.github.alessiopalomba.ghisa.model.dto.AgendaItemDto;
import io.github.alessiopalomba.ghisa.model.dto.MacrosDto;
import io.github.alessiopalomba.ghisa.model.dto.MealCoachDto;
import io.github.alessiopalomba.ghisa.model.dto.MealCoachRequestDto;
import io.github.alessiopalomba.ghisa.model.dto.MealDishDto;
import io.github.alessiopalomba.ghisa.model.dto.MealEatenDto;
import io.github.alessiopalomba.ghisa.model.dto.MealEntryDto;
import io.github.alessiopalomba.ghisa.model.dto.MealIngredientDto;
import io.github.alessiopalomba.ghisa.model.dto.MealPrefsDto;
import io.github.alessiopalomba.ghisa.model.dto.MealSuggestionDto;
import io.github.alessiopalomba.ghisa.model.dto.MealTimeDto;
import io.github.alessiopalomba.ghisa.model.dto.NutritionDayDto;
import io.github.alessiopalomba.ghisa.model.dto.NutritionTargetsDto;
import io.github.alessiopalomba.ghisa.model.dto.SupplementDayItemDto;
import io.github.alessiopalomba.ghisa.model.dto.SupplementDto;
import io.github.alessiopalomba.ghisa.repository.MealCoachRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/**
 * The coach at meal times (ADR 0036): which meal it is, what is kept for it, and whether Claude may be called. The call
 * itself is the controller's, outside any transaction.
 */
@Service
public class MealCoachService {

    /** New proposals and retries in a day. */
    static final int MAX_OTHERS = 5;

    /** All the calls of a day, whatever the meal times are changed to. */
    static final int MAX_CALLS = 15;

    private static final Duration STALE = Duration.ofMinutes(5);
    private static final int MAX_TEXT = 500;
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final MealCoachRepository repository;
    private final DayTimeService dayTimes;
    private final FoodDiaryService diary;
    private final SupplementIntakeService intakes;
    private final CurrentUser currentUser;
    private final Clock clock;
    private final ZoneId zone;

    public MealCoachService(
            MealCoachRepository repository,
            DayTimeService dayTimes,
            FoodDiaryService diary,
            SupplementIntakeService intakes,
            CurrentUser currentUser,
            Clock clock,
            GhisaProperties properties) {
        this.repository = repository;
        this.dayTimes = dayTimes;
        this.diary = diary;
        this.intakes = intakes;
        this.currentUser = currentUser;
        this.clock = clock;
        this.zone = properties.zone();
    }

    /** What to show now; {@code call} is set when Claude has to be asked, and the meal is then marked as under way. */
    public record Turn(MealCoachDto view, MealSlot call) {}

    @Transactional(readOnly = true)
    public Optional<MealPrefsDto> preferences() {
        return repository.preferences(currentUser.id());
    }

    @Transactional
    public MealPrefsDto save(MealPrefsDto input) {
        MealPrefsDto saved = new MealPrefsDto(
                text(input.allergies()),
                text(input.avoid()),
                input.cookingMinutes() == null ? 30 : input.cookingMinutes(),
                Boolean.TRUE.equals(input.onRequestOnly()));
        require(saved.cookingMinutes() >= 5 && saved.cookingMinutes() <= 180, "Tempo per cucinare: da 5 a 180 minuti");
        repository.save(currentUser.id(), saved);
        return saved;
    }

    @Transactional
    public Turn open(ZoneId at, MealCoachRequestDto request, NutritionTargetsDto targets) {
        List<MealTimeDto> meals = dayTimes.get().meals();
        if (meals.isEmpty()) {
            return new Turn(empty(MealCoachState.NO_TIMES, null), null);
        }
        Instant now = clock.instant();
        MealSlot slot = MealWindow.at(meals, now, at).orElse(null);
        if (slot == null) {
            return new Turn(empty(MealCoachState.OUTSIDE, null), null);
        }
        UUID user = currentUser.id();
        MealPrefsDto prefs = repository.preferences(user).orElse(null);
        if (prefs == null) {
            return new Turn(empty(MealCoachState.SETUP, slot), null);
        }
        repository.lock(user);
        MealSuggestionRow row = repository.find(user, slot).orElse(null);
        boolean wanted;
        if (row == null) {
            if (prefs.onRequestOnly() && !request.ask()) {
                return new Turn(empty(MealCoachState.ON_REQUEST, slot), null);
            }
            wanted = true;
        } else {
            wanted = request.another() && !row.eaten() && !underWay(row);
        }
        boolean another = row != null && wanted;
        if (wanted
                && repository.calls(user, slot.date()) < MAX_CALLS
                && (!another || repository.others(user, slot.date()) < MAX_OTHERS)) {
            repository.claim(user, slot, another, now);
            return new Turn(view(slot, targets), slot);
        }
        MealCoachDto view = row == null ? empty(MealCoachState.FAILED, slot) : view(slot, targets);
        return new Turn(wanted ? withMessage(view, "Hai finito le proposte di oggi.") : view, null);
    }

    @Transactional
    public void answered(MealSlot slot, MealSuggestionDto suggestion) {
        repository.answered(currentUser.id(), slot, JSON.writeValueAsString(suggestion));
    }

    @Transactional
    public void failed(MealSlot slot, String message) {
        repository.failed(currentUser.id(), slot, message);
    }

    /** The box of a meal that has a row. A stored proposal is checked again: allergies may have changed since. */
    @Transactional(readOnly = true)
    public MealCoachDto view(MealSlot slot, NutritionTargetsDto targets) {
        UUID user = currentUser.id();
        MealSuggestionRow row = repository.find(user, slot).orElseThrow();
        MealSuggestionDto kept = kept(row);
        String message = row.error();
        MealCoachState state;
        String allergies =
                repository.preferences(user).map(MealPrefsDto::allergies).orElse("");
        if (underWay(row)) {
            state = MealCoachState.PENDING;
        } else if (kept == null) {
            state = MealCoachState.FAILED;
            message = message == null ? "La proposta non è arrivata: riprova." : message;
        } else if (!row.eaten() && MealAllergens.found(allergies, texts(kept))) {
            state = MealCoachState.FAILED;
            message = "La proposta salvata non va bene con le tue allergie: chiedine un'altra.";
        } else {
            state = MealCoachState.READY;
        }
        boolean ready = state == MealCoachState.READY;
        LocalDate day = diaryDate(slot);
        List<SupplementDayItemDto> supplements = !ready
                ? List.of()
                : intakes.day(day).supplements().stream()
                        .filter(s -> kept.supplements().contains(s.supplement().id()))
                        .toList();
        return new MealCoachDto(
                state,
                slot.name(),
                slot.date(),
                slot.time(),
                ready ? kept.main() : null,
                ready ? kept.quick() : null,
                supplements,
                left(day, targets),
                row.eaten(),
                Math.max(
                        0,
                        Math.min(
                                MAX_OTHERS - repository.others(user, slot.date()),
                                MAX_CALLS - repository.calls(user, slot.date()))),
                message);
    }

    /** What the prompt of one meal is made of. */
    @Transactional(readOnly = true)
    public String prompt(MealSlot slot, ZoneId at, NutritionTargetsDto targets, List<AgendaItemDto> agenda) {
        LocalDate day = diaryDate(slot);
        List<MealTimeDto> meals = dayTimes.get().meals();
        return MealPrompt.of(
                slot,
                LocalTime.ofInstant(clock.instant(), at),
                repository.preferences(currentUser.id()).orElseThrow(),
                left(day, targets),
                (int) meals.stream().filter(m -> m.time().isAfter(slot.time())).count(),
                diary.day(day, targets).entries().stream()
                        .map(MealEntryDto::name)
                        .toList(),
                agenda.stream()
                        .filter(i -> i.date().equals(day))
                        .map(i -> i.session().time() + " " + i.session().kind()
                                + (i.title() == null ? "" : " " + i.title()) + " (" + i.status() + ")")
                        .toList(),
                notTaken(day));
    }

    /** The supplements still to take on the day of this meal, in the order the prompt numbers them. */
    @Transactional(readOnly = true)
    public List<SupplementDto> offered(MealSlot slot) {
        return notTaken(diaryDate(slot));
    }

    public MealSuggestionDto read(String answer, List<SupplementDto> offered) {
        String allergies = preferences().map(MealPrefsDto::allergies).orElse("");
        return MealResponseParser.parse(answer, offered, allergies);
    }

    /** One tap: into the diary, and the suggested supplements are ticked. A repeat adds nothing. */
    @Transactional
    public void eaten(MealEatenDto meal) {
        require(meal.date() != null && meal.time() != null, "Manca il pasto");
        UUID user = currentUser.id();
        MealSlot slot = new MealSlot(mealName(meal.time()), meal.date(), meal.time());
        repository.lock(user);
        MealSuggestionRow row = repository
                .find(user, slot)
                .filter(r -> r.payload() != null)
                .orElseThrow(() -> new ResourceNotFoundException("Nessuna proposta per questo pasto"));
        if (row.eaten()) {
            return;
        }
        LocalDate day = diaryDate(slot);
        String seed = "meal-coach/" + slot.date() + "/" + slot.time();
        diary.save(
                UUID.nameUUIDFromBytes(seed.getBytes(StandardCharsets.UTF_8)),
                new MealEntryDto(
                        null,
                        day,
                        type(slot.name()),
                        meal.name(),
                        meal.grams(),
                        meal.kcal(),
                        meal.protein(),
                        meal.carbs(),
                        meal.fat()));
        List<UUID> suggested = kept(row).supplements();
        notTaken(day).stream()
                .map(SupplementDto::id)
                .filter(suggested::contains)
                .forEach(id -> intakes.take(day, id));
        repository.eaten(user, slot);
    }

    private String mealName(LocalTime time) {
        return dayTimes.get().meals().stream()
                .filter(m -> m.time().equals(time))
                .map(MealTimeDto::name)
                .findFirst()
                .orElse("");
    }

    static MealType type(String name) {
        String text = name.toLowerCase(Locale.ROOT);
        return text.contains("colazione")
                ? MealType.BREAKFAST
                : text.contains("pranzo") ? MealType.LUNCH : text.contains("cena") ? MealType.DINNER : MealType.SNACK;
    }

    /** A meal of tomorrow prepared before midnight is eaten, and counted, today. */
    private LocalDate diaryDate(MealSlot slot) {
        LocalDate today = LocalDate.ofInstant(clock.instant(), zone);
        return slot.date().isAfter(today) ? today : slot.date();
    }

    private List<SupplementDto> notTaken(LocalDate day) {
        return intakes.day(day).supplements().stream()
                .filter(s -> !s.taken())
                .map(SupplementDayItemDto::supplement)
                .toList();
    }

    private MacrosDto left(LocalDate day, NutritionTargetsDto targets) {
        if (targets == null) {
            return null;
        }
        NutritionDayDto today = diary.day(day, targets);
        return new MacrosDto(
                Math.round(targets.kcal() - today.totals().kcal()),
                Math.round(targets.protein() - today.totals().protein()),
                Math.round(targets.carbs() - today.totals().carbs()),
                Math.round(targets.fat() - today.totals().fat()));
    }

    private boolean underWay(MealSuggestionRow row) {
        return row.pending() && row.updatedAt().isAfter(clock.instant().minus(STALE));
    }

    private static MealSuggestionDto kept(MealSuggestionRow row) {
        return row.payload() == null ? null : JSON.readValue(row.payload(), MealSuggestionDto.class);
    }

    private static List<String> texts(MealSuggestionDto suggestion) {
        return Stream.of(suggestion.main(), suggestion.quick())
                .flatMap(MealCoachService::texts)
                .toList();
    }

    static Stream<String> texts(MealDishDto dish) {
        return Stream.concat(
                Stream.concat(Stream.of(dish.name()), dish.steps().stream()),
                dish.ingredients().stream().map(MealIngredientDto::name));
    }

    private static String text(String value) {
        String text = value == null ? "" : value.strip();
        require(text.length() <= MAX_TEXT && text.indexOf('\0') < 0, "Al massimo 500 caratteri");
        return text;
    }

    private static MealCoachDto empty(MealCoachState state, MealSlot slot) {
        return new MealCoachDto(
                state,
                slot == null ? null : slot.name(),
                slot == null ? null : slot.date(),
                slot == null ? null : slot.time(),
                null,
                null,
                List.of(),
                null,
                false,
                0,
                null);
    }

    private static MealCoachDto withMessage(MealCoachDto v, String message) {
        return new MealCoachDto(
                v.state(),
                v.meal(),
                v.date(),
                v.time(),
                v.main(),
                v.quick(),
                v.supplements(),
                v.left(),
                v.eaten(),
                v.othersLeft(),
                message);
    }
}
