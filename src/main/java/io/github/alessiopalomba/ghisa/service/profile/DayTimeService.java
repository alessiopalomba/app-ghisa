package io.github.alessiopalomba.ghisa.service.profile;

import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.MealTimeDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.DayTimesDto;
import io.github.alessiopalomba.ghisa.repository.profile.DayTimeRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** When the signed-in user wakes up and eats (ADR 0034). */
@Service
public class DayTimeService {

    static final int MAX_MEALS = 10;
    static final int MAX_NAME = 50;

    private final DayTimeRepository times;
    private final CurrentUser currentUser;

    public DayTimeService(DayTimeRepository times, CurrentUser currentUser) {
        this.times = times;
        this.currentUser = currentUser;
    }

    @Transactional(readOnly = true)
    public DayTimesDto get() {
        return times.find(currentUser.id());
    }

    @Transactional
    public DayTimesDto save(DayTimesDto input) {
        if (input.meals() == null || input.meals().size() > MAX_MEALS) {
            throw new InvalidRequestException("I pasti sono al massimo " + MAX_MEALS);
        }
        for (MealTimeDto meal : input.meals()) {
            if (meal == null
                    || meal.name() == null
                    || meal.name().isBlank()
                    || meal.name().strip().length() > MAX_NAME
                    // Postgres cannot store it: better a 400 than a 500.
                    || meal.name().indexOf('\0') >= 0) {
                throw new InvalidRequestException("Ogni pasto ha un nome di al massimo " + MAX_NAME + " caratteri");
            }
            if (meal.time() == null) {
                throw new InvalidRequestException("Ogni pasto ha un orario");
            }
        }
        List<MealTimeDto> meals = input.meals().stream()
                .map(m -> new MealTimeDto(m.name().strip(), m.time().truncatedTo(ChronoUnit.MINUTES)))
                .sorted(Comparator.comparing(MealTimeDto::time))
                .toList();
        DayTimesDto saved = new DayTimesDto(
                input.wakeTime() == null ? null : input.wakeTime().truncatedTo(ChronoUnit.MINUTES), meals);
        times.replace(currentUser.id(), saved);
        return saved;
    }
}
