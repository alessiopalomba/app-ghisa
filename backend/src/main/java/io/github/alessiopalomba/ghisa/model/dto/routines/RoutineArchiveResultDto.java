package io.github.alessiopalomba.ghisa.model.dto.routines;

import java.util.List;

/** What an archive did: the titles of the routines that went into the archive. */
public record RoutineArchiveResultDto(List<String> titles) {

    public RoutineArchiveResultDto {
        titles = List.copyOf(titles);
    }
}
