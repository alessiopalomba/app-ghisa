package io.github.alessiopalomba.ghisa.service.supplements;

import io.github.alessiopalomba.ghisa.exception.ResourceNotFoundException;
import io.github.alessiopalomba.ghisa.model.UserItemId;
import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementDto;
import io.github.alessiopalomba.ghisa.model.supplements.Supplement;
import io.github.alessiopalomba.ghisa.repository.supplements.SupplementRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import io.github.alessiopalomba.ghisa.service.account.RowQuota;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The current user's supplements (ADR 0031). Nothing about them is ever logged. */
@Service
public class SupplementService {

    private final RowQuota quota;
    private final SupplementRepository supplements;
    private final CurrentUser currentUser;

    public SupplementService(SupplementRepository supplements, CurrentUser currentUser, RowQuota quota) {
        this.quota = quota;
        this.supplements = supplements;
        this.currentUser = currentUser;
    }

    @Transactional(readOnly = true)
    public List<SupplementDto> all() {
        List<SupplementDto> all = supplements.findByIdUserIdOrderByNameAscIdIdAsc(currentUser.id()).stream()
                .map(Supplement::toDto)
                .toList();
        return all.stream()
                .map(s -> new SupplementDto(
                        s.id(),
                        s.name(),
                        s.catalogKey(),
                        s.doseAmount(),
                        s.doseUnit(),
                        s.timing(),
                        s.notes(),
                        s.active(),
                        SupplementCatalog.warning(s, all)))
                .toList();
    }

    @Transactional(readOnly = true)
    public SupplementDto get(UUID id) {
        return all().stream().filter(s -> s.id().equals(id)).findFirst().orElseThrow(() -> notFound(id));
    }

    /** Creates the supplement or replaces the whole of it. */
    @Transactional
    public SupplementDto save(UUID id, SupplementDto content) {
        SupplementValidator.validate(content);
        UserItemId key = locked(id);
        Supplement supplement = supplements.findById(key).orElseGet(() -> {
            quota.requireRoomFor(RowQuota.Kind.SUPPLEMENTS);
            return new Supplement(key);
        });
        supplement.apply(content);
        supplements.save(supplement);
        return get(id);
    }

    /** Its intakes go with it. */
    @Transactional
    public void delete(UUID id) {
        supplements.delete(supplements.findById(locked(id)).orElseThrow(() -> notFound(id)));
    }

    /** Queues with the other writers of this supplement and fails if the user has none with this id. */
    @Transactional
    public void lockExisting(UUID id) {
        if (!supplements.existsById(locked(id))) {
            throw notFound(id);
        }
    }

    private UserItemId locked(UUID id) {
        UserItemId key = new UserItemId(currentUser.id(), id);
        supplements.lock("supplement/" + key.userId() + "/" + key.id());
        return key;
    }

    private static ResourceNotFoundException notFound(UUID id) {
        return new ResourceNotFoundException("No supplement " + id);
    }
}
