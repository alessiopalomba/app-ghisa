package io.github.alessiopalomba.ghisa.service.supplements;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementDayDto;
import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementDayItemDto;
import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementIntakeDto;
import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementSummaryDto;
import io.github.alessiopalomba.ghisa.model.supplements.SupplementIntake;
import io.github.alessiopalomba.ghisa.model.supplements.SupplementIntakeId;
import io.github.alessiopalomba.ghisa.repository.supplements.SupplementIntakeRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import io.github.alessiopalomba.ghisa.service.account.RowQuota;
import io.github.alessiopalomba.ghisa.service.nutrition.NutritionValidator;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Which supplements the current user took on which day (ADR 0031). */
@Service
public class SupplementIntakeService {

    private static final int SUMMARY_DAYS = 7;

    private final RowQuota quota;
    private final SupplementIntakeRepository intakes;
    private final SupplementService supplements;
    private final CurrentUser currentUser;
    private final Clock clock;
    private final GhisaProperties properties;

    public SupplementIntakeService(
            SupplementIntakeRepository intakes,
            SupplementService supplements,
            CurrentUser currentUser,
            Clock clock,
            GhisaProperties properties,
            RowQuota quota) {
        this.quota = quota;
        this.intakes = intakes;
        this.supplements = supplements;
        this.currentUser = currentUser;
        this.clock = clock;
        this.properties = properties;
    }

    @Transactional(readOnly = true)
    public SupplementDayDto day(LocalDate date) {
        NutritionValidator.date(date, today());
        Set<UUID> taken = intakes.findByIdUserIdAndIdDate(currentUser.id(), date).stream()
                .map(i -> i.id().supplementId())
                .collect(Collectors.toSet());
        return new SupplementDayDto(
                date,
                supplements.all().stream()
                        .filter(s -> s.active())
                        .map(s -> new SupplementDayItemDto(s, taken.contains(s.id())))
                        .toList());
    }

    /** Marking the same day twice keeps one intake. */
    @Transactional
    public void take(LocalDate date, UUID supplementId) {
        NutritionValidator.date(date, today());
        supplements.lockExisting(supplementId);
        SupplementIntakeId id = key(date, supplementId);
        if (!intakes.existsById(id)) {
            quota.requireRoomFor(RowQuota.Kind.SUPPLEMENT_INTAKES);
        }
        intakes.save(new SupplementIntake(id));
    }

    @Transactional
    public void untake(LocalDate date, UUID supplementId) {
        NutritionValidator.date(date, today());
        supplements.lockExisting(supplementId);
        intakes.findById(key(date, supplementId)).ifPresent(intakes::delete);
    }

    @Transactional(readOnly = true)
    public List<SupplementIntakeDto> all() {
        return intakes.findByIdUserIdOrderByIdDateAscIdSupplementIdAsc(currentUser.id()).stream()
                .map(i -> new SupplementIntakeDto(i.id().supplementId(), i.id().date()))
                .toList();
    }

    /** The active supplements over the seven days before today, which is not over yet. */
    @Transactional(readOnly = true)
    public List<SupplementSummaryDto> summary() {
        List<SupplementIntake> week = intakes.findByIdUserIdAndIdDateBetween(
                currentUser.id(), today().minusDays(SUMMARY_DAYS), today().minusDays(1));
        return supplements.all().stream()
                .filter(s -> s.active())
                .map(s -> new SupplementSummaryDto(
                        s.name(),
                        s.doseAmount(),
                        s.doseUnit(),
                        (int) week.stream()
                                .filter(i -> i.id().supplementId().equals(s.id()))
                                .count(),
                        s.warning() != null))
                .toList();
    }

    private SupplementIntakeId key(LocalDate date, UUID supplementId) {
        return new SupplementIntakeId(currentUser.id(), supplementId, date);
    }

    private LocalDate today() {
        return LocalDate.now(clock.withZone(properties.zone()));
    }
}
