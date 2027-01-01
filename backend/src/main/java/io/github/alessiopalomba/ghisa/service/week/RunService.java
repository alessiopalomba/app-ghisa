package io.github.alessiopalomba.ghisa.service.week;

import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.UserItemId;
import io.github.alessiopalomba.ghisa.model.dto.week.RunDto;
import io.github.alessiopalomba.ghisa.model.week.Run;
import io.github.alessiopalomba.ghisa.repository.week.RunRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import io.github.alessiopalomba.ghisa.service.account.RowQuota;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The current user's runs (ADR 0033). */
@Service
public class RunService {

    private final RunRepository runs;
    private final CurrentUser currentUser;
    private final RowQuota quota;

    public RunService(RunRepository runs, CurrentUser currentUser, RowQuota quota) {
        this.runs = runs;
        this.currentUser = currentUser;
        this.quota = quota;
    }

    /** Oldest first. */
    @Transactional(readOnly = true)
    public List<RunDto> all() {
        return runs.findByIdUserIdOrderByDateAscIdIdAsc(currentUser.id()).stream()
                .map(Run::toDto)
                .toList();
    }

    /** Creates the run or replaces the whole of it: sending it twice keeps one. */
    @Transactional
    public RunDto save(UUID id, RunDto content, LocalDate today) {
        ScheduleValidator.run(content, today);
        UserItemId key = locked(id);
        Run run = runs.findById(key).orElseGet(() -> {
            quota.requireRoomFor(RowQuota.Kind.RUNS);
            return new Run(key);
        });
        run.apply(content);
        return runs.save(run).toDto();
    }

    @Transactional
    public void delete(UUID id) {
        runs.delete(runs.findById(locked(id)).orElseThrow(() -> new ResourceNotFoundException("No run " + id)));
    }

    private UserItemId locked(UUID id) {
        UserItemId key = new UserItemId(currentUser.id(), id);
        runs.lock("run/" + key.userId() + "/" + key.id());
        return key;
    }
}
