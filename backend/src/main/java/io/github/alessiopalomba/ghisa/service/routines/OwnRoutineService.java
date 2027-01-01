package io.github.alessiopalomba.ghisa.service.routines;

import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.exception.RoutineConflictException;
import io.github.alessiopalomba.ghisa.model.dto.routines.ArchivedRoutineDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineImportDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditDto;
import io.github.alessiopalomba.ghisa.model.routines.OwnRoutine;
import io.github.alessiopalomba.ghisa.model.routines.OwnRoutineId;
import io.github.alessiopalomba.ghisa.repository.routines.OwnRoutineRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import io.github.alessiopalomba.ghisa.service.account.RowQuota;
import io.github.alessiopalomba.ghisa.service.hevy.HevyLinks;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Predicate;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The current user's routines made in Ghisa (ADR 0029). Never writes to Hevy. */
@Service
public class OwnRoutineService {

    private final RowQuota quota;
    private final OwnRoutineRepository routines;
    private final CurrentUser currentUser;
    private final Clock clock;
    private final OwnRoutineLinks links;

    public OwnRoutineService(
            OwnRoutineRepository routines,
            CurrentUser currentUser,
            Clock clock,
            RowQuota quota,
            OwnRoutineLinks links) {
        this.links = links;
        this.quota = quota;
        this.routines = routines;
        this.currentUser = currentUser;
        this.clock = clock;
    }

    /** The routines in use, by title: the archived ones are offered only by {@link #archived}. */
    @Transactional(readOnly = true)
    public List<OwnRoutineDto> list() {
        return stored().stream()
                .filter(r -> r.archivedAt() == null)
                .map(OwnRoutineService::dto)
                .toList();
    }

    /** Archived ones too: what knows a past workout or an old reference needs them. */
    @Transactional(readOnly = true)
    public List<OwnRoutineDto> all() {
        return stored().stream().map(OwnRoutineService::dto).toList();
    }

    /** Newest first. */
    @Transactional(readOnly = true)
    public List<ArchivedRoutineDto> archived() {
        return stored().stream()
                .filter(r -> r.archivedAt() != null)
                .sorted(Comparator.comparing(OwnRoutine::archivedAt).reversed())
                .map(r -> new ArchivedRoutineDto(r.archivedAt(), dto(r)))
                .toList();
    }

    /**
     * Archives the routines in use among {@code references} (own ids, or the Hevy ids they were imported from); the
     * others are left alone. Returns the titles of those archived.
     */
    @Transactional
    public List<String> archive(Collection<String> references) {
        // An immutable list throws on contains(null): a routine made here has no Hevy id.
        return archiveWhere(r -> references.contains(r.ownId().toString())
                || r.sourceHevyId() != null && references.contains(r.sourceHevyId()));
    }

    /** Every routine in use of one folder, the name exactly as written: the routines page groups them so. */
    @Transactional
    public List<String> archiveFolder(String folder) {
        List<String> titles = folder == null ? List.of() : archiveWhere(r -> folder.equals(r.folder()));
        if (titles.isEmpty()) {
            throw new ResourceNotFoundException("La cartella non ha schede da archiviare.");
        }
        return titles;
    }

    @Transactional
    public void archive(UUID id) {
        OwnRoutine routine = existing(id);
        if (routine.archivedAt() == null) {
            routines.setArchivedAt(new OwnRoutineId(currentUser.id(), id), now());
        }
    }

    @Transactional
    public void restore(UUID id) {
        existing(id);
        routines.setArchivedAt(new OwnRoutineId(currentUser.id(), id), null);
    }

    private List<String> archiveWhere(Predicate<OwnRoutine> wanted) {
        Instant now = now();
        List<OwnRoutine> found = stored().stream()
                .filter(r -> r.archivedAt() == null && wanted.test(r))
                .toList();
        found.forEach(r -> routines.setArchivedAt(new OwnRoutineId(currentUser.id(), r.ownId()), now));
        return found.stream().map(OwnRoutine::title).toList();
    }

    /** As the app reads it: Hevy's standard exercises under Ghisa's ids (ADR 0042). */
    private static OwnRoutineDto dto(OwnRoutine routine) {
        return HevyLinks.linked(routine.toDto());
    }

    private OwnRoutine existing(UUID id) {
        return routines.findById(new OwnRoutineId(currentUser.id(), id))
                .orElseThrow(() -> new ResourceNotFoundException("No Ghisa routine " + id));
    }

    private List<OwnRoutine> stored() {
        return routines.findByIdUserIdOrderByTitleAscIdIdAsc(currentUser.id());
    }

    /** Creates the routine or replaces the whole of it. */
    @Transactional
    public OwnRoutineDto save(UUID id, OwnRoutineDto content) {
        OwnRoutineValidator.validate(content);
        OwnRoutineId key = locked(id);
        OwnRoutine stored = routines.findById(key).orElse(null);
        Instant expected = content.expectedUpdatedAt();
        if (expected != null && (stored == null || !expected.equals(stored.updatedAt()))) {
            throw new RoutineConflictException(
                    "La scheda è stata modificata o eliminata nel frattempo: ricaricala e rifai le modifiche.");
        }
        if (stored == null) {
            quota.requireRoomFor(RowQuota.Kind.ROUTINES);
        }
        OwnRoutine routine = stored == null ? new OwnRoutine(key, null) : stored;
        routine.replace(content, now());
        return dto(routines.save(routine));
    }

    /** Gone for good: the phases and the program lose it, and the import does not copy its Hevy original again. */
    @Transactional
    public void delete(UUID id, LocalDate today) {
        OwnRoutine routine = routines.findById(locked(id))
                .orElseThrow(() -> new ResourceNotFoundException("No Ghisa routine " + id));
        UUID user = currentUser.id();
        Set<String> references = new HashSet<>();
        references.add(id.toString());
        if (routine.sourceHevyId() != null) {
            references.add(routine.sourceHevyId());
            routines.dismiss(user, routine.sourceHevyId());
        }
        routines.delete(routine);
        links.unlink(user, references, today);
    }

    @Transactional(readOnly = true)
    public Set<String> dismissed() {
        return Set.copyOf(routines.dismissed(currentUser.id()));
    }

    /**
     * Copies the given Hevy routines not copied yet and, in the same transaction, moves every stored reference to a
     * copied routine onto the copy. {@code folders}: routine id to folder title.
     */
    @Transactional
    public OwnRoutineImportDto importFromHevy(List<RoutineEditDto> hevy, Map<String, String> folders) {
        UUID user = currentUser.id();
        routines.lock("routine-import/" + user);
        Set<String> known = routines.findByIdUserIdOrderByTitleAscIdIdAsc(user).stream()
                .map(OwnRoutine::sourceHevyId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        int imported = 0;
        int skipped = 0;
        List<String> cut = new ArrayList<>();
        for (RoutineEditDto source :
                hevy.stream().filter(r -> !known.contains(r.id())).toList()) {
            OwnRoutineDto copy = OwnRoutineImport.copy(source, folders.get(source.id()));
            try {
                OwnRoutineValidator.validate(copy);
            } catch (InvalidRequestException e) {
                skipped++;
                continue;
            }
            OwnRoutine routine = new OwnRoutine(new OwnRoutineId(user, UUID.randomUUID()), source.id());
            routine.replace(copy, now());
            routines.save(routine);
            imported++;
            if (OwnRoutineImport.cuts(source)) {
                cut.add(copy.title());
            }
        }
        links.relink(
                user,
                stored().stream()
                        .filter(r -> r.sourceHevyId() != null)
                        .collect(Collectors.toMap(
                                OwnRoutine::sourceHevyId, r -> r.ownId().toString())));
        return new OwnRoutineImportDto(imported, skipped, cut);
    }

    /** Milliseconds: Postgres and a JavaScript date both keep them, so the client can send the value back. */
    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MILLIS);
    }

    /** The key of the user's routine, after waiting for whoever else is writing it. */
    private OwnRoutineId locked(UUID id) {
        OwnRoutineId key = new OwnRoutineId(currentUser.id(), id);
        routines.lock("routine/" + key.userId() + "/" + key.id());
        return key;
    }
}
