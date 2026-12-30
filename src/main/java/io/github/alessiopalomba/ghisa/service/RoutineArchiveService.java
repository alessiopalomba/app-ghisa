package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.RoutineArchive;
import io.github.alessiopalomba.ghisa.repository.RoutineArchiveRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import java.time.Clock;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The full copies of the routines of finished phases (ADR 0020). A copy is made once per routine and never changed. */
@Service
public class RoutineArchiveService {

    private final RoutineArchiveRepository archive;
    private final CurrentUser currentUser;
    private final Clock clock;

    public RoutineArchiveService(RoutineArchiveRepository archive, CurrentUser currentUser, Clock clock) {
        this.archive = archive;
        this.currentUser = currentUser;
        this.clock = clock;
    }

    /** Keeps a full copy of the routine; if there already is one it is returned as it is (the first copy is the one that counts). */
    @Transactional
    public RoutineArchive keepCopy(String routineId, String title, String payload, UUID phaseId, String folderTitle) {
        UUID user = currentUser.id();
        return archive.findByUserIdAndRoutineId(user, routineId)
                .orElseGet(() -> archive.save(new RoutineArchive(
                        UUID.randomUUID(), user, routineId, title, payload, phaseId, folderTitle, clock.instant())));
    }

    /** Hevy has confirmed the move: the routine now shows as archived. */
    @Transactional
    public void markMoved(UUID id) {
        archive.findById(id).filter(a -> a.movedOnHevyAt() == null).ifPresent(a -> a.movedOnHevy(clock.instant()));
    }

    /** Hides the routine from Ghisa: a copy is kept (made now if there is none) and nothing changes on Hevy. */
    @Transactional
    public void hide(String routineId, String title, String payload, String folderTitle) {
        RoutineArchive copy = keepCopy(routineId, title, payload, null, folderTitle);
        if (copy.hiddenAt() == null) {
            copy.hide(clock.instant());
        }
    }

    /** Deletes a copy for good. If the routine was only hidden it shows again in Ghisa; Hevy is not touched. */
    @Transactional
    public void delete(UUID id) {
        RoutineArchive copy = archive.findById(id)
                .filter(a -> a.userId().equals(currentUser.id()))
                .orElseThrow(() -> new ResourceNotFoundException("No archived routine " + id));
        archive.delete(copy);
    }

    @Transactional(readOnly = true)
    public List<RoutineArchive> list() {
        return archive.findByUserIdOrderByArchivedAtDescTitleAsc(currentUser.id());
    }
}
