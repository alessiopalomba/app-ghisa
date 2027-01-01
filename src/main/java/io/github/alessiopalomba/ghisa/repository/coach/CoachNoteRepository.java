package io.github.alessiopalomba.ghisa.repository.coach;

import io.github.alessiopalomba.ghisa.model.coach.CoachNote;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** Database access to the coach's notes. */
public interface CoachNoteRepository extends JpaRepository<CoachNote, UUID> {

    List<CoachNote> findByUserIdOrderByCreatedAtAscIdAsc(UUID userId);

    Optional<CoachNote> findByIdAndUserId(UUID id, UUID userId);
}
