package io.github.alessiopalomba.ghisa.service.week;

import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionChoiceDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionVersionDto;
import io.github.alessiopalomba.ghisa.model.week.PlannedSession;
import io.github.alessiopalomba.ghisa.model.week.PlannedSessionId;
import io.github.alessiopalomba.ghisa.model.week.SessionChoice;
import io.github.alessiopalomba.ghisa.model.week.SessionChoiceId;
import io.github.alessiopalomba.ghisa.model.week.SessionKind;
import io.github.alessiopalomba.ghisa.repository.week.PlannedSessionRepository;
import io.github.alessiopalomba.ghisa.repository.week.SessionChoiceRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import io.github.alessiopalomba.ghisa.service.account.RowQuota;
import io.github.alessiopalomba.ghisa.service.history.WorkoutValidator;
import io.github.alessiopalomba.ghisa.service.nutrition.NutritionValidator;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The current user's weekly program and what they say about single days (ADR 0033). */
@Service
public class ScheduleService {

    private static final int RECOVERY_DAYS = 7;
    private static final int MOVE_DAYS = 7;

    private static final Comparator<SessionDto> IN_WEEK_ORDER = Comparator.<SessionDto>comparingInt(
                    s -> s.weekday() == null ? 0 : s.weekday())
            .thenComparing(SessionDto::time)
            .thenComparing(SessionDto::id);

    private final PlannedSessionRepository sessions;
    private final SessionChoiceRepository choices;
    private final CurrentUser currentUser;
    private final RowQuota quota;

    public ScheduleService(
            PlannedSessionRepository sessions,
            SessionChoiceRepository choices,
            CurrentUser currentUser,
            RowQuota quota) {
        this.sessions = sessions;
        this.choices = choices;
        this.currentUser = currentUser;
        this.quota = quota;
    }

    /** The program in force. */
    @Transactional(readOnly = true)
    public List<SessionDto> current() {
        return sessions.findByIdUserId(currentUser.id()).stream()
                .filter(s -> s.validUntil() == null)
                .map(PlannedSession::toDto)
                .sorted(IN_WEEK_ORDER)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<SessionVersionDto> versions() {
        return sessions.findByIdUserId(currentUser.id()).stream()
                .map(PlannedSession::version)
                .toList();
    }

    /** Holds the program still until the transaction ends. */
    @Transactional
    public void lock() {
        sessions.lock("schedule/" + currentUser.id());
    }

    /**
     * The new program counts from {@code today}: what changes or goes is closed as of today, so the days before keep
     * what was planned then.
     */
    @Transactional
    public List<SessionDto> replace(List<SessionDto> content, LocalDate today) {
        ScheduleValidator.sessions(content);
        UUID user = currentUser.id();
        sessions.lock("schedule/" + user);
        Map<UUID, PlannedSession> open = sessions.findByIdUserId(user).stream()
                .filter(s -> s.validUntil() == null)
                .collect(Collectors.toMap(s -> s.id().id(), Function.identity()));
        Set<UUID> changed = new HashSet<>();
        for (SessionDto session : content) {
            PlannedSession old = open.remove(session.id());
            if (old != null && old.toDto().equals(session)) {
                continue;
            }
            if (old != null && old.toDto().kind() == SessionKind.ROUTINE) {
                changed.add(session.id());
            }
            // Changed again on the same day: the same row, which no past day has seen.
            if (old != null && !old.id().validFrom().isBefore(today)) {
                old.apply(session);
                continue;
            }
            if (old != null) {
                old.closeOn(today);
            }
            PlannedSessionId id = new PlannedSessionId(user, session.id(), today);
            PlannedSession version = sessions.findById(id).orElseGet(() -> {
                quota.requireRoomFor(RowQuota.Kind.SCHEDULE);
                return new PlannedSession(id);
            });
            version.apply(session);
            sessions.save(version);
        }
        open.values().stream()
                .map(PlannedSession::toDto)
                .filter(s -> s.kind() == SessionKind.ROUTINE)
                .forEach(s -> changed.add(s.id()));
        cancelMoves(user, changed, today);
        for (PlannedSession gone : open.values()) {
            if (gone.id().validFrom().isBefore(today)) {
                gone.closeOn(today);
            } else {
                sessions.delete(gone);
            }
        }
        return current();
    }

    @Transactional(readOnly = true)
    public List<SessionChoiceDto> choices() {
        return choices.findByIdUserId(currentUser.id()).stream()
                .map(SessionChoice::toDto)
                .toList();
    }

    /** "Salto". Marking it twice keeps one. */
    @Transactional
    public void skip(LocalDate date, UUID sessionId, LocalDate today) {
        choice(date, sessionId, today).skip();
    }

    /** A session that changed or went takes with it the moves still to come. */
    private void cancelMoves(UUID user, Set<UUID> sessionIds, LocalDate today) {
        for (SessionChoice choice : choices.findByIdUserId(user)) {
            SessionChoiceDto said = choice.toDto();
            if (sessionIds.contains(said.sessionId())
                    && said.movedTo() != null
                    && !said.movedTo().isBefore(today)) {
                choice.moveTo(null, null, null);
            }
        }
    }

    /** Takes back the skip and the recovery answer of that day; a move stays. */
    @Transactional
    public void forget(LocalDate date, UUID sessionId) {
        choices.findById(new SessionChoiceId(currentUser.id(), sessionId, date)).ifPresent(choice -> {
            if (choice.toDto().movedTo() == null) {
                choices.delete(choice);
            } else {
                choice.takeBack();
            }
        });
    }

    /** {@code on} {@code null}: it will not be made up. The answer can be changed by giving another. */
    @Transactional
    public void recover(LocalDate date, UUID sessionId, LocalDate on, LocalDate today) {
        WorkoutValidator.require(
                on == null || on.isAfter(date) && !on.isAfter(date.plusDays(RECOVERY_DAYS)),
                "Giorno di recupero: entro una settimana da quello saltato");
        choice(date, sessionId, today).recoverOn(on);
    }

    /**
     * Moves the occurrence that the program has on {@code date}, and only that one, to another day or time (ADR
     * 0039). Back to its own day and time, the move is forgotten. {@code routine}: the one it has now, which it
     * keeps where it goes; {@code null} if it is not of strength.
     */
    @Transactional
    public void move(LocalDate date, UUID sessionId, LocalDate on, LocalTime time, String routine, LocalDate today) {
        WorkoutValidator.require(
                on != null
                        && time != null
                        && date != null
                        && !on.isBefore(today)
                        && Math.abs(ChronoUnit.DAYS.between(date, on)) <= MOVE_DAYS,
                "Sposta da oggi in poi, di una settimana al massimo");
        // A past day only if its occurrence was moved ahead and is still to come.
        WorkoutValidator.require(
                !date.isBefore(today)
                        || choices().stream()
                                .anyMatch(c -> c.sessionId().equals(sessionId)
                                        && c.date().equals(date)
                                        && c.movedTo() != null
                                        && !c.movedTo().isBefore(today)),
                "Quel giorno è passato");
        SessionChoice choice = choice(date, sessionId, today);
        SessionDto planned = plannedOn(date, sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Session " + sessionId + " is not on " + date));
        WorkoutValidator.require(on.equals(date) || !occurs(on, sessionId, date), "Quel giorno c'è già");
        boolean back = on.equals(date) && time.equals(planned.time());
        choice.moveTo(back ? null : on, back ? null : time, routine);
    }

    /** Whether the session is already on {@code day}, its occurrence of {@code moving} aside. */
    private boolean occurs(LocalDate day, UUID sessionId, LocalDate moving) {
        List<SessionChoiceDto> moves = choices().stream()
                .filter(c -> c.sessionId().equals(sessionId) && c.movedTo() != null)
                .toList();
        boolean movedHere = moves.stream()
                .anyMatch(c -> day.equals(c.movedTo()) && !c.date().equals(moving));
        boolean movedAway = moves.stream().anyMatch(c -> c.date().equals(day) && !day.equals(c.movedTo()));
        return movedHere || !movedAway && plannedOn(day, sessionId).isPresent();
    }

    /** The session as the program has it on that day, before any move. */
    private Optional<SessionDto> plannedOn(LocalDate date, UUID sessionId) {
        return sessions.findByIdUserId(currentUser.id()).stream()
                .filter(s -> s.id().id().equals(sessionId)
                        && !s.id().validFrom().isAfter(date)
                        && (s.validUntil() == null || date.isBefore(s.validUntil())))
                .map(PlannedSession::toDto)
                .filter(s -> s.weekday() == null
                        || s.weekday() == date.getDayOfWeek().getValue())
                .findFirst();
    }

    private SessionChoice choice(LocalDate date, UUID sessionId, LocalDate today) {
        NutritionValidator.date(date, today);
        if (sessions.findByIdUserId(currentUser.id()).stream()
                .noneMatch(s -> s.id().id().equals(sessionId))) {
            throw new ResourceNotFoundException("No session " + sessionId);
        }
        SessionChoiceId id = new SessionChoiceId(currentUser.id(), sessionId, date);
        choices.lock("choice/" + id.userId() + "/" + sessionId + "/" + date);
        return choices.findById(id).orElseGet(() -> {
            quota.requireRoomFor(RowQuota.Kind.CHOICES);
            return choices.save(new SessionChoice(id));
        });
    }
}
