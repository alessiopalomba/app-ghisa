package io.github.alessiopalomba.hevyinsights.repository;

import io.github.alessiopalomba.hevyinsights.model.HevyResourceKind;
import io.github.alessiopalomba.hevyinsights.model.HevyResourceRaw;
import io.github.alessiopalomba.hevyinsights.model.HevyResourceRawId;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** Table {@code hevy_resource_raw}. */
public interface HevyResourceRawRepository extends JpaRepository<HevyResourceRaw, HevyResourceRawId> {

    List<HevyResourceRaw> findByIdUserIdAndIdKind(UUID userId, HevyResourceKind kind);

    /** The resources of the kind that still exist on Hevy. */
    List<HevyResourceRaw> findByIdUserIdAndIdKindAndDeletedAtIsNull(UUID userId, HevyResourceKind kind);
}