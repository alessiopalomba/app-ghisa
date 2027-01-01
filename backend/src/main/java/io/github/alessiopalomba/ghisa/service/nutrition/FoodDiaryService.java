package io.github.alessiopalomba.ghisa.service.nutrition;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.UserItemId;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.MacrosDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.MealEntryDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.MealItemDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionDayDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionGoalViewDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionSummaryDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionTargetsDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.SavedMealLogDto;
import io.github.alessiopalomba.ghisa.model.nutrition.MealEntry;
import io.github.alessiopalomba.ghisa.repository.nutrition.MealEntryRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import io.github.alessiopalomba.ghisa.service.account.RowQuota;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.function.ToDoubleFunction;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The current user's food diary (ADR 0030). */
@Service
public class FoodDiaryService {

    private static final int SUMMARY_DAYS = 7;
    private static final int EATEN_DAYS = 60;
    private static final int EATEN_LIMIT = 100;

    private final RowQuota quota;
    private final MealEntryRepository entries;
    private final CurrentUser currentUser;
    private final Clock clock;
    private final GhisaProperties properties;

    public FoodDiaryService(
            MealEntryRepository entries,
            CurrentUser currentUser,
            Clock clock,
            GhisaProperties properties,
            RowQuota quota) {
        this.quota = quota;
        this.entries = entries;
        this.currentUser = currentUser;
        this.clock = clock;
        this.properties = properties;
    }

    @Transactional(readOnly = true)
    public NutritionDayDto day(LocalDate date, NutritionTargetsDto targets) {
        NutritionValidator.date(date, today());
        List<MealEntryDto> day = entries.findByIdUserIdAndDateOrderByNameAscIdIdAsc(currentUser.id(), date).stream()
                .map(MealEntry::toDto)
                .sorted(Comparator.comparing(MealEntryDto::meal))
                .toList();
        return new NutritionDayDto(date, day, total(day, 1), targets);
    }

    /** What was eaten lately, each food once with its latest portion, the most recent first. */
    @Transactional(readOnly = true)
    public List<MealItemDto> eaten() {
        LocalDate today = today();
        Set<String> seen = new HashSet<>();
        return entries.findByIdUserIdAndDateBetween(currentUser.id(), today.minusDays(EATEN_DAYS), today).stream()
                .map(MealEntry::toDto)
                .sorted(Comparator.comparing(MealEntryDto::date).reversed().thenComparing(MealEntryDto::name))
                .filter(e -> seen.add(e.name().toLowerCase(Locale.ROOT)))
                .limit(EATEN_LIMIT)
                .map(e -> new MealItemDto(e.name(), e.grams(), e.kcal(), e.protein(), e.carbs(), e.fat()))
                .toList();
    }

    /** Creates the entry or replaces the whole of it. */
    @Transactional
    public MealEntryDto save(UUID id, MealEntryDto content) {
        NutritionValidator.validate(content, today());
        UserItemId key = locked(id);
        MealEntry entry = entries.findById(key).orElseGet(() -> {
            quota.requireRoomFor(RowQuota.Kind.MEAL_ENTRIES);
            return new MealEntry(key);
        });
        entry.apply(content);
        return entries.save(entry).toDto();
    }

    @Transactional
    public void delete(UUID id) {
        MealEntry entry =
                entries.findById(locked(id)).orElseThrow(() -> new ResourceNotFoundException("No diary entry " + id));
        entries.delete(entry);
    }

    /** Adds the entries of {@code from} to {@code to}. The new ids follow from the source, so a repeat adds nothing. */
    @Transactional
    public void copy(LocalDate to, LocalDate from) {
        NutritionValidator.date(to, today());
        NutritionValidator.date(from, today());
        if (to.equals(from)) {
            throw new InvalidRequestException("Scegli un giorno diverso da quello di destinazione");
        }
        UUID user = currentUser.id();
        entries.lock("nutrition-add/" + user);
        for (MealEntry source : entries.findByIdUserIdAndDateOrderByNameAscIdIdAsc(user, from)) {
            MealEntryDto e = source.toDto();
            add(
                    to + "/" + e.id(),
                    new MealEntryDto(
                            null, to, e.meal(), e.name(), e.grams(), e.kcal(), e.protein(), e.carbs(), e.fat()));
        }
    }

    /** Adds the portions of a saved meal; the same request id twice adds nothing. */
    @Transactional
    public void log(UUID mealId, List<MealItemDto> items, SavedMealLogDto request) {
        NutritionValidator.date(request.date(), today());
        if (request.requestId() == null || request.meal() == null) {
            throw new InvalidRequestException("Servono requestId e pasto (BREAKFAST, LUNCH, DINNER o SNACK)");
        }
        entries.lock("nutrition-add/" + currentUser.id());
        for (int i = 0; i < items.size(); i++) {
            MealItemDto item = items.get(i);
            add(
                    request.requestId() + "/" + mealId + "/" + i,
                    new MealEntryDto(
                            null,
                            request.date(),
                            request.meal(),
                            item.name(),
                            item.grams(),
                            item.kcal(),
                            item.protein(),
                            item.carbs(),
                            item.fat()));
        }
    }

    @Transactional(readOnly = true)
    public List<MealEntryDto> all() {
        return entries.findByIdUserIdOrderByDateAscIdIdAsc(currentUser.id()).stream()
                .map(MealEntry::toDto)
                .toList();
    }

    /** Today is left out: it is not over yet. */
    @Transactional(readOnly = true)
    public NutritionSummaryDto summary(NutritionGoalViewDto goal) {
        List<MealEntryDto> week = entries
                .findByIdUserIdAndDateBetween(currentUser.id(), today().minusDays(SUMMARY_DAYS), today().minusDays(1))
                .stream()
                .map(MealEntry::toDto)
                .toList();
        int days = (int) week.stream().map(MealEntryDto::date).distinct().count();
        return new NutritionSummaryDto(goal, days, total(week, Math.max(1, days)));
    }

    private void add(String seed, MealEntryDto content) {
        UserItemId key =
                new UserItemId(currentUser.id(), UUID.nameUUIDFromBytes(seed.getBytes(StandardCharsets.UTF_8)));
        if (!entries.existsById(key)) {
            quota.requireRoomFor(RowQuota.Kind.MEAL_ENTRIES);
            MealEntry entry = new MealEntry(key);
            entry.apply(content);
            entries.save(entry);
        }
    }

    /** The sum divided by {@code days}, to one decimal. */
    private static MacrosDto total(List<MealEntryDto> list, int days) {
        return new MacrosDto(
                sum(list, MealEntryDto::kcal, days),
                sum(list, MealEntryDto::protein, days),
                sum(list, MealEntryDto::carbs, days),
                sum(list, MealEntryDto::fat, days));
    }

    private static double sum(List<MealEntryDto> list, ToDoubleFunction<MealEntryDto> value, int days) {
        return Math.round(list.stream().mapToDouble(value).sum() / days * 10) / 10.0;
    }

    private LocalDate today() {
        return LocalDate.now(clock.withZone(properties.zone()));
    }

    private UserItemId locked(UUID id) {
        UserItemId key = new UserItemId(currentUser.id(), id);
        entries.lock("meal-entry/" + key.userId() + "/" + key.id());
        return key;
    }
}
