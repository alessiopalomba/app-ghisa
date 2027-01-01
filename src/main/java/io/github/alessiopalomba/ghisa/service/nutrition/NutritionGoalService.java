package io.github.alessiopalomba.ghisa.service.nutrition;

import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionGoalDto;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.NutritionGoalViewDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.BodyMeasurementDto;
import io.github.alessiopalomba.ghisa.model.nutrition.NutritionGoal;
import io.github.alessiopalomba.ghisa.repository.nutrition.NutritionGoalRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import io.github.alessiopalomba.ghisa.service.profile.ProfileService;
import java.time.Clock;
import java.time.Year;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The current user's nutrition goal and the targets that follow from it (ADR 0030). */
@Service
public class NutritionGoalService {

    private static final String WEIGHT = "weight_kg";

    private final NutritionGoalRepository goals;
    private final ProfileService profiles;
    private final CurrentUser currentUser;
    private final Clock clock;

    public NutritionGoalService(
            NutritionGoalRepository goals, ProfileService profiles, CurrentUser currentUser, Clock clock) {
        this.goals = goals;
        this.profiles = profiles;
        this.currentUser = currentUser;
        this.clock = clock;
    }

    /** {@code measurements}: the body measurements, for the weight when the goal has none. */
    @Transactional(readOnly = true)
    public NutritionGoalViewDto view(List<BodyMeasurementDto> measurements) {
        NutritionGoalDto goal = saved();
        Double weight = goal != null && goal.weightKg() != null ? goal.weightKg() : latestWeight(measurements);
        return NutritionTargets.of(goal, profiles.get(), weight, Year.now(clock).getValue());
    }

    /** Null if nothing was saved. */
    @Transactional(readOnly = true)
    public NutritionGoalDto saved() {
        return goals.findById(currentUser.id()).map(NutritionGoal::toDto).orElse(null);
    }

    @Transactional
    public void save(NutritionGoalDto input) {
        NutritionValidator.validate(input);
        UUID user = currentUser.id();
        goals.lock("nutrition-goal/" + user);
        NutritionGoal goal = goals.findById(user).orElseGet(() -> new NutritionGoal(user));
        goal.apply(input);
        goals.save(goal);
    }

    public static Double latestWeight(List<BodyMeasurementDto> measurements) {
        return measurements.stream()
                .filter(m -> Objects.requireNonNullElse(m.values().get(WEIGHT), 0.0) > 0)
                .max(Comparator.comparing(BodyMeasurementDto::date))
                .map(m -> m.values().get(WEIGHT))
                .orElse(null);
    }
}
