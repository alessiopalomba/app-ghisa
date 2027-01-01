package io.github.alessiopalomba.ghisa.service.profile;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryInputDto;
import io.github.alessiopalomba.ghisa.model.profile.EstimateSource;
import io.github.alessiopalomba.ghisa.model.profile.Injury;
import io.github.alessiopalomba.ghisa.repository.profile.InjuryRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import io.github.alessiopalomba.ghisa.service.account.RowQuota;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Creates, changes and lists the injuries (ADR 0017), checking what the user sends. */
@Service
public class InjuryService {

    static final Pattern MUSCLE_KEY = Pattern.compile("[a-z_]{2,30}");
    private static final int MAX_TEXT = 1000;

    private final RowQuota quota;
    private final InjuryRepository injuries;
    private final CurrentUser currentUser;
    private final ZoneId zone;
    private final Clock clock;

    public InjuryService(
            InjuryRepository injuries,
            GhisaProperties properties,
            CurrentUser currentUser,
            Clock clock,
            RowQuota quota) {
        this.quota = quota;
        this.injuries = injuries;
        this.currentUser = currentUser;
        this.zone = properties.zone();
        this.clock = clock;
    }

    /** Newest first. */
    @Transactional(readOnly = true)
    public List<InjuryDto> list() {
        LocalDate today = today();
        return injuries.findByUserIdOrderByStartedOnDescIdAsc(currentUser.id()).stream()
                .map(i -> toDto(i, today))
                .toList();
    }

    @Transactional
    public InjuryDto create(InjuryInputDto input) {
        LocalDate today = today();
        validate(input, today);
        quota.requireRoomFor(RowQuota.Kind.INJURIES);
        Injury injury = new Injury(UUID.randomUUID(), currentUser.id(), input, today, clock.instant());
        return toDto(injuries.save(injury), today);
    }

    @Transactional
    public InjuryDto update(UUID id, InjuryInputDto input) {
        LocalDate today = today();
        validate(input, today);
        Injury injury = injuries.findByIdAndUserId(id, currentUser.id())
                .orElseThrow(() -> new ResourceNotFoundException("No injury " + id));
        if (injury.estimateSource() == EstimateSource.DOCTOR && input.estimateSource() == EstimateSource.CLAUDE) {
            throw new InvalidRequestException(
                    "La stima del medico non viene sostituita da quella del coach: cambiala a mano.");
        }
        injury.apply(input, today, clock.instant());
        return toDto(injury, today);
    }

    @Transactional
    public void delete(UUID id) {
        Injury injury = injuries.findByIdAndUserId(id, currentUser.id())
                .orElseThrow(() -> new ResourceNotFoundException("No injury " + id));
        injuries.delete(injury);
    }

    @Transactional(readOnly = true)
    public InjuryDto get(UUID id) {
        return injuries.findByIdAndUserId(id, currentUser.id())
                .map(i -> toDto(i, today()))
                .orElseThrow(() -> new ResourceNotFoundException("No injury " + id));
    }

    private LocalDate today() {
        return LocalDate.now(clock.withZone(zone));
    }

    private static void validate(InjuryInputDto in, LocalDate today) {
        require(in.bodyArea() != null && !in.bodyArea().isBlank(), "Indica la zona del corpo.");
        require(in.bodyArea().strip().length() <= 80, "Zona del corpo: al massimo 80 caratteri.");
        require(in.kind() != null, "Indica il tipo di infortunio.");
        require(in.status() != null, "Indica lo stato dell'infortunio.");
        require(in.startedOn() != null, "Indica da quando.");
        require(!in.startedOn().isAfter(today), "La data di inizio non può essere nel futuro.");
        require(
                in.description() == null || in.description().length() <= MAX_TEXT,
                "La descrizione è troppo lunga: al massimo 1000 caratteri.");
        require(
                in.currentCondition() == null || in.currentCondition().length() <= MAX_TEXT,
                "Le note su come stai superano i 1000 caratteri: accorciale, anche dalla pagina Infortuni.");
        require(in.muscleGroups() != null && in.muscleGroups().size() <= 10, "Al massimo 10 muscoli.");
        require(
                in.muscleGroups().stream()
                        .allMatch(m -> m != null && MUSCLE_KEY.matcher(m).matches()),
                "Muscoli non riconosciuti.");
        require(
                in.estimatedRecoveryDays() == null
                        || (in.estimatedRecoveryDays() >= 1 && in.estimatedRecoveryDays() <= 730),
                "I giorni di recupero vanno da 1 a 730.");
        require(in.estimatedRecoveryDays() == null || in.estimateSource() != null, "Manca la fonte della stima.");
    }

    private static void require(boolean condition, String message) {
        if (!condition) {
            throw new InvalidRequestException(message);
        }
    }

    static InjuryDto toDto(Injury i, LocalDate today) {
        LocalDate expected =
                i.estimatedRecoveryDays() == null ? null : i.estimateSetOn().plusDays(i.estimatedRecoveryDays());
        Integer daysLeft = expected == null ? null : (int) ChronoUnit.DAYS.between(today, expected);
        return new InjuryDto(
                i.id(),
                i.bodyArea(),
                i.kind(),
                i.description(),
                i.currentCondition(),
                i.status(),
                i.muscleGroups(),
                i.startedOn(),
                i.estimatedRecoveryDays(),
                i.estimateSource(),
                i.estimateSetOn(),
                expected,
                daysLeft,
                i.resolvedOn());
    }
}
