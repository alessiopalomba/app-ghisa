package io.github.alessiopalomba.ghisa.service.week;

import io.github.alessiopalomba.ghisa.model.dto.week.AgendaItemDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionChoiceDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionVersionDto;
import io.github.alessiopalomba.ghisa.model.week.AgendaStatus;
import io.github.alessiopalomba.ghisa.model.week.SessionKind;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * The weekly program day by day, worked out from the data alone (ADR 0033): no scheduled job, nothing to update.
 *
 * <p>Strength sessions are a sequence, read from the strength slots of a week. A pointer moves on only when one is done,
 * on any day and at any time; a slot left empty leaves it where it is, so the same routine comes at the next slot and
 * the others follow, unless the user chose a day to make it up. Runs, the morning routine and rest never move.
 */
public final class Agenda {

    /** What happened: {@code workouts} by day, the routines done in the order they were done. */
    public record Done(
            Map<LocalDate, List<String>> workouts,
            Map<LocalDate, Integer> runs,
            Set<LocalDate> mornings,
            List<SessionChoiceDto> choices) {}

    private static final int DAYS_IN_WEEK = 7;

    private final List<SessionVersionDto> versions;
    private final Done done;
    private final LocalDate today;
    private final Map<String, String> sameRoutine;
    /** Routines of the program that no longer exist: out of the rotation. */
    private final Set<String> gone;

    private final List<Item> items = new ArrayList<>();
    /** Missed or skipped strength sessions still waiting for their day. */
    private final List<Item> waiting = new ArrayList<>();

    private List<String> sequence = List.of();
    private int pointer;
    /** Positions after the pointer already done out of turn: passed over when the pointer gets there. */
    private final Set<Integer> ahead = new HashSet<>();

    /** Routines whose turn went to a moved session (they keep it wherever it goes), still to be done. */
    private final List<String> reserved = new ArrayList<>();
    /** Those of a moved session that was then missed: the next strength slot takes them first. */
    private final List<String> owed = new ArrayList<>();

    /** A routine was done in advance, outside any slot: the next strength slot has nothing to make up. */
    private boolean early;

    private static final class Item {
        private final LocalDate date;
        private final SessionDto session;
        private final AgendaStatus status;
        private final boolean recovery;
        private LocalDate movedTo;
        /** A workout was done for it: nothing left to ask. */
        private boolean madeUp;
        /** Its session had been done in advance. */
        private boolean covered;

        private Item(LocalDate date, SessionDto session, AgendaStatus status, boolean recovery) {
            this.date = date;
            this.session = session;
            this.status = status;
            this.recovery = recovery;
        }
    }

    private Agenda(
            List<SessionVersionDto> versions,
            Done done,
            LocalDate today,
            Map<String, String> sameRoutine,
            Set<String> gone) {
        this.versions = versions;
        this.done = done;
        this.today = today;
        this.sameRoutine = sameRoutine;
        this.gone = gone;
    }

    /**
     * The planned sessions from {@code from} to {@code to}, in order of day and time. {@code sameRoutine} maps the id
     * of a routine to the one that stands for it (an imported copy and its Hevy original are one); {@code gone} holds
     * the ids, after that mapping, of the deleted ones. Titles are left empty.
     */
    public static List<AgendaItemDto> of(
            List<SessionVersionDto> versions,
            Done done,
            LocalDate today,
            LocalDate from,
            LocalDate to,
            Map<String, String> sameRoutine,
            Set<String> gone) {
        Agenda agenda = new Agenda(versions, done, today, sameRoutine, gone);
        versions.stream()
                .map(SessionVersionDto::validFrom)
                .min(Comparator.naturalOrder())
                .ifPresent(start -> start.datesUntil(to.plusDays(1)).forEach(agenda::day));
        return agenda.items.stream()
                .filter(i -> !i.date.isBefore(from) && !i.date.isAfter(to))
                .map(agenda::dto)
                .toList();
    }

    private AgendaItemDto dto(Item item) {
        SessionChoiceDto choice = choice(item.date, item.session);
        Boolean recover = choice == null ? null : choice.recover();
        LocalDate offer = null;
        boolean missed = item.status == AgendaStatus.MOVED || item.status == AgendaStatus.SKIPPED;
        if (missed && item.session.kind() == SessionKind.ROUTINE && !item.recovery && !item.madeUp && !item.covered) {
            offer = Boolean.TRUE.equals(recover) ? choice.recoverOn() : freeDay(item.date);
            offer = offer == null || offer.isBefore(today) ? null : offer;
        }
        LocalDate movedFrom = item.recovery
                ? null
                : done.choices().stream()
                        .filter(c ->
                                item.date.equals(c.movedTo()) && c.sessionId().equals(item.session.id()))
                        .map(SessionChoiceDto::date)
                        .findFirst()
                        .orElse(null);
        return new AgendaItemDto(
                item.date, item.session, null, item.status, item.movedTo, item.recovery, offer, recover, movedFrom);
    }

    /** The first day without strength or rest planned, from today on, before the next strength day. */
    private LocalDate freeDay(LocalDate missed) {
        LocalDate day = missed.plusDays(1);
        for (int i = 0; i < DAYS_IN_WEEK; i++, day = day.plusDays(1)) {
            List<SessionDto> planned = planned(day);
            if (planned.stream().anyMatch(s -> s.kind() == SessionKind.ROUTINE)) {
                return null;
            }
            if (!day.isBefore(today) && planned.stream().noneMatch(s -> s.kind() == SessionKind.REST)) {
                return day;
            }
        }
        return null;
    }

    private List<SessionDto> active(LocalDate date) {
        return versions.stream()
                .filter(v -> !v.validFrom().isAfter(date) && (v.validUntil() == null || date.isBefore(v.validUntil())))
                .map(SessionVersionDto::session)
                .sorted(Comparator.comparing(SessionDto::time).thenComparing(SessionDto::id))
                .toList();
    }

    /** The sessions of the day: those of the program, less the ones moved away, plus the ones moved here. */
    private List<SessionDto> planned(LocalDate date) {
        List<SessionDto> planned = new ArrayList<>(regular(date).stream()
                .filter(s -> {
                    SessionChoiceDto choice = choice(date, s);
                    return choice == null || choice.movedTo() == null;
                })
                .toList());
        for (SessionChoiceDto move : done.choices()) {
            if (date.equals(move.movedTo())) {
                regular(move.date()).stream()
                        .filter(s -> s.id().equals(move.sessionId()))
                        .forEach(s -> planned.add(at(s, move.movedTime())));
            }
        }
        planned.sort(Comparator.comparing(SessionDto::time).thenComparing(SessionDto::id));
        return planned;
    }

    private List<SessionDto> regular(LocalDate date) {
        return active(date).stream()
                .filter(s -> isOn(s, date.getDayOfWeek().getValue()))
                .toList();
    }

    private static SessionDto at(SessionDto s, LocalTime time) {
        return new SessionDto(
                s.id(),
                s.weekday(),
                time,
                s.kind(),
                s.routineId(),
                s.runKind(),
                s.durationSeconds(),
                s.distanceMeters(),
                s.notes());
    }

    private void day(LocalDate date) {
        follow(active(date));
        reserve(date);
        // Before the day's workouts: one of them may be the recovery itself.
        List<SessionDto> recoveries = recoveries(date);
        List<String> late = new ArrayList<>();
        List<String> workouts = date.isAfter(today) ? List.of() : turns(date, late);
        List<SessionDto> ofDay = new ArrayList<>(planned(date));
        ofDay.addAll(recoveries);
        ofDay.sort(Comparator.comparing(SessionDto::time));
        // A moved session has its own routine: only a workout of it may fill it, the others fill the other slots.
        List<String> free = new ArrayList<>(workouts);
        Map<SessionDto, String> filled = new IdentityHashMap<>();
        Map<SessionDto, String> pinnedSlots = new IdentityHashMap<>();
        for (SessionDto s : ofDay) {
            String kept = s.kind() == SessionKind.ROUTINE && !recoveries.contains(s) ? movedHere(date, s) : null;
            if (kept != null) {
                pinnedSlots.put(s, kept);
                if (free.remove(kept)) {
                    filled.put(s, kept);
                }
            }
        }
        long slots = ofDay.stream()
                .filter(s -> s.kind() == SessionKind.ROUTINE && !pinnedSlots.containsKey(s))
                .count();
        boolean inAdvance = free.size() - late.size() > 0 && free.size() > slots;
        int strength = 0;
        int runs = 0;
        for (SessionDto session : ofDay) {
            switch (session.kind()) {
                case ROUTINE -> {
                    // Nothing to do with an emptied sequence.
                    if (!sequence.isEmpty()) {
                        String kept = pinnedSlots.get(session);
                        String workout = kept != null
                                ? filled.get(session)
                                : strength < free.size() ? free.get(strength++) : null;
                        strength(date, session, workout, kept, recoveries.contains(session));
                    }
                }
                case RUN -> fixed(date, session, runs++ < done.runs().getOrDefault(date, 0));
                case MORNING -> fixed(date, session, done.mornings().contains(date));
                case REST -> items.add(new Item(date, session, AgendaStatus.PENDING, false));
            }
        }
        early |= inAdvance;
    }

    /**
     * A moved strength session takes the turn of its routine on the first of its two days, so that the others keep
     * theirs.
     */
    private void reserve(LocalDate date) {
        for (SessionChoiceDto move : done.choices()) {
            if (move.movedTo() == null || !date.equals(Collections.min(List.of(move.date(), move.movedTo())))) {
                continue;
            }
            String routine = pinned(move);
            if (routine != null) {
                take(routine);
                reserved.add(routine);
            }
        }
    }

    /**
     * Takes the first turn of the routine still free, in a later round if this one's is already done: a moved session
     * left without a turn would read as done.
     */
    private void take(String routine) {
        int turn = pointer;
        while (ahead.contains(turn) || !sequence.get(position(turn)).equals(routine)) {
            turn++;
        }
        ahead.add(turn);
    }

    /** The routine a move carries with it, or {@code null} if it has none or it left the program. */
    private String pinned(SessionChoiceDto move) {
        if (move.movedRoutine() == null) {
            return null;
        }
        String routine = sameRoutine.getOrDefault(move.movedRoutine(), move.movedRoutine());
        return sequence.contains(routine) ? routine : null;
    }

    private String movedHere(LocalDate date, SessionDto slot) {
        return done.choices().stream()
                .filter(c -> date.equals(c.movedTo()) && c.sessionId().equals(slot.id()))
                .map(this::pinned)
                .filter(java.util.Objects::nonNull)
                .findFirst()
                .orElse(null);
    }

    /** The strength sessions still missing that the user said they would make up on this day. */
    private List<SessionDto> recoveries(LocalDate date) {
        return done.choices().stream()
                .filter(c -> date.equals(c.recoverOn()))
                // One done after all, on its own day or since, leaves nothing to make up.
                .filter(c -> waiting.stream()
                        .anyMatch(i -> !i.covered
                                && i.date.equals(c.date())
                                && i.session.id().equals(c.sessionId())))
                .flatMap(c -> planned(c.date()).stream()
                        .filter(s -> s.id().equals(c.sessionId()) && s.kind() == SessionKind.ROUTINE))
                .toList();
    }

    private static boolean isOn(SessionDto session, int weekday) {
        return session.weekday() == null || session.weekday() == weekday;
    }

    private void fixed(LocalDate date, SessionDto session, boolean isDone) {
        AgendaStatus status = isDone
                ? AgendaStatus.DONE
                : skipped(date, session) || date.isBefore(today) ? AgendaStatus.SKIPPED : AgendaStatus.PENDING;
        items.add(new Item(date, session, status, false));
    }

    private SessionChoiceDto choice(LocalDate date, SessionDto session) {
        return done.choices().stream()
                .filter(c -> c.sessionId().equals(session.id()) && c.date().equals(date))
                .findFirst()
                .orElse(null);
    }

    private boolean skipped(LocalDate date, SessionDto session) {
        SessionChoiceDto choice = choice(date, session);
        return choice != null && choice.skipped();
    }

    private void strength(LocalDate date, SessionDto slot, String workout, String kept, boolean recovery) {
        boolean covered = !recovery && kept == null && early;
        early &= recovery || kept != null;
        if (workout != null) {
            items.add(new Item(date, with(slot, workout), AgendaStatus.DONE, recovery));
            return;
        }
        if (kept != null) {
            moved(date, slot, kept);
            return;
        }
        String next = owed.isEmpty() ? sequence.get(position(next(pointer))) : owed.getFirst();
        if (skipped(date, slot) || date.isBefore(today)) {
            Item item = new Item(
                    date, with(slot, next), skipped(date, slot) ? AgendaStatus.SKIPPED : AgendaStatus.MOVED, recovery);
            item.covered = covered;
            items.add(item);
            waiting.add(item);
            return;
        }
        // To come: shown as if each one will be done.
        items.add(new Item(date, with(slot, next), AgendaStatus.PENDING, recovery));
        arrived(date, next, false);
        if (!owed.remove(next)) {
            advance();
        }
    }

    /** A moved session with no workout on its day: it has its own routine and moves no one else. */
    private void moved(LocalDate date, SessionDto slot, String routine) {
        boolean missed = skipped(date, slot) || date.isBefore(today);
        if (!reserved.contains(routine)) {
            // Done in the meantime.
            items.add(new Item(date, with(slot, routine), AgendaStatus.DONE, false));
            return;
        }
        AgendaStatus status =
                !missed ? AgendaStatus.PENDING : skipped(date, slot) ? AgendaStatus.SKIPPED : AgendaStatus.MOVED;
        Item item = new Item(date, with(slot, routine), status, false);
        items.add(item);
        reserved.remove(routine);
        if (missed) {
            owed.add(routine);
            waiting.add(item);
        }
    }

    /**
     * The workouts of a day that belong to the sequence, each moving it on. {@code late} gets those that were a session
     * missed before.
     */
    private List<String> turns(LocalDate date, List<String> late) {
        List<String> counted = new ArrayList<>();
        for (String id : done.workouts().getOrDefault(date, List.of())) {
            String routine = sameRoutine.getOrDefault(id, id);
            if (!sequence.contains(routine)) {
                // A deleted routine still fills the slot it was done in, without moving the others.
                if (gone.contains(routine)) {
                    counted.add(routine);
                }
                continue;
            }
            int at = next(pointer);
            // Its turn was already taken by a moved session.
            if (reserved.remove(routine) || owed.remove(routine)) {
                arrived(date, routine, true);
                counted.add(routine);
                continue;
            }
            if (sequence.get(position(at)).equals(routine)) {
                advance();
            } else {
                for (int i = at + 1; i < at + sequence.size(); i++) {
                    if (!ahead.contains(i) && sequence.get(position(i)).equals(routine)) {
                        ahead.add(i);
                        break;
                    }
                }
            }
            if (arrived(date, routine, true)) {
                late.add(routine);
            }
            counted.add(routine);
        }
        return counted;
    }

    /** True if a missed session was waiting for this routine. */
    private boolean arrived(LocalDate date, String routine, boolean workout) {
        return waiting.removeIf(item -> {
            boolean same = item.session.routineId().equals(routine) && !item.date.isAfter(date);
            if (same) {
                item.movedTo = date;
                item.madeUp = workout;
            }
            return same;
        });
    }

    /** Keeps what was next when the program changes; on the first day it is the first routine of the week. */
    private void follow(List<SessionDto> active) {
        List<String> now = new ArrayList<>();
        for (int weekday = 1; weekday <= DAYS_IN_WEEK; weekday++) {
            for (SessionDto s : active) {
                if (s.kind() == SessionKind.ROUTINE && isOn(s, weekday)) {
                    String routine = sameRoutine.getOrDefault(s.routineId(), s.routineId());
                    if (!gone.contains(routine)) {
                        now.add(routine);
                    }
                }
            }
        }
        if (now.equals(sequence)) {
            return;
        }
        pointer = resume(now);
        ahead.clear();
        reserved.retainAll(now);
        owed.retainAll(now);
        early = false;
        sequence = now;
        // A moved session not done yet keeps its turn in the new sequence too.
        reserved.forEach(this::take);
    }

    /**
     * Where the new sequence goes on: at the first of the routines still to come that it has, the same one of its
     * repetitions (in A, B, A, C the second A stays the second A).
     */
    private int resume(List<String> now) {
        for (int turn = pointer; turn < pointer + sequence.size(); turn++) {
            if (ahead.contains(turn)) {
                continue;
            }
            String routine = sequence.get(position(turn));
            int repetition = Collections.frequency(sequence.subList(0, position(turn)), routine);
            int at = -1;
            for (int i = 0; i < now.size() && repetition >= 0; i++) {
                if (now.get(i).equals(routine)) {
                    at = i;
                    repetition--;
                }
            }
            if (at >= 0) {
                return at;
            }
        }
        return 0;
    }

    private int position(int turn) {
        return turn % sequence.size();
    }

    private int next(int turn) {
        while (ahead.contains(turn)) {
            turn++;
        }
        return turn;
    }

    private void advance() {
        pointer = next(pointer) + 1;
    }

    private static SessionDto with(SessionDto slot, String routine) {
        return new SessionDto(
                slot.id(), slot.weekday(), slot.time(), slot.kind(), routine, null, null, null, slot.notes());
    }
}
