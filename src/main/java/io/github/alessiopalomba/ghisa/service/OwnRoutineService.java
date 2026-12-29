package io.github.alessiopalomba.ghisa.service;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.OwnRoutine;
import io.github.alessiopalomba.ghisa.model.OwnRoutineId;
import io.github.alessiopalomba.ghisa.model.dto.OwnRoutineDto;
import io.github.alessiopalomba.ghisa.model.dto.RoutineEditDto;
import io.github.alessiopalomba.ghisa.repository.OwnRoutineRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;

/** The current user's routines made in Ghisa (ADR 0029). Never writes to Hevy. */
@Service
public class OwnRoutineService {

    private final OwnRoutineRepository routines;
    private final CurrentUser currentUser;
    private final Clock clock;

    public OwnRoutineService(OwnRoutineRepository routines, CurrentUser currentUser, Clock clock) {
        this.routines = routines;
        this.currentUser = currentUser;
        this.clock = clock;
    }

    /** By title. */
    @Transactional(readOnly = true)
    public List<OwnRoutineDto> list() {
        return routines.findByIdUserIdOrderByTitleAscIdIdAsc(currentUser.id()).stream().map(OwnRoutine::toDto).toList();
    }

    /** Creates the routine or replaces the whole of it. */
    @Transactional
    public OwnRoutineDto save(UUID id, OwnRoutineDto content) {
        OwnRoutineValidator.validate(content);
        OwnRoutineId key = locked(id);
        OwnRoutine routine = routines.findById(key).orElseGet(() -> new OwnRoutine(key, null));
        routine.replace(content, now());
        return routines.save(routine).toDto();
    }

    @Transactional
    public void delete(UUID id) {
        OwnRoutine routine = routines.findById(locked(id))
                .orElseThrow(() -> new ResourceNotFoundException("No Ghisa routine " + id));
        routines.delete(routine);
    }

    /** Copies the given Hevy routines not copied yet; returns how many. {@code folders}: routine id to folder title. */
    @Transactional
    public int importFromHevy(List<RoutineEditDto> hevy, Map<String, String> folders) {
        UUID user = currentUser.id();
        routines.lock("routine-import/" + user);
        Set<String> known = routines.findByIdUserIdOrderByTitleAscIdIdAsc(user).stream().map(OwnRoutine::sourceHevyId)
                .filter(Objects::nonNull).collect(Collectors.toSet());
        List<RoutineEditDto> missing = hevy.stream().filter(r -> !known.contains(r.id())).toList();
        for (RoutineEditDto source : missing) {
            OwnRoutine routine = new OwnRoutine(new OwnRoutineId(user, UUID.randomUUID()), source.id());
            routine.replace(OwnRoutineImport.copy(source, folders.get(source.id())), now());
            routines.save(routine);
        }
        return missing.size();
    }

    /** Cut to what Postgres keeps, so the answer to a write equals the next read. */
    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MICROS);
    }

    /** The key of the user's routine, after waiting for whoever else is writing it. */
    private OwnRoutineId locked(UUID id) {
        OwnRoutineId key = new OwnRoutineId(currentUser.id(), id);
        routines.lock("routine/" + key.userId() + "/" + key.id());
        return key;
    }
}
