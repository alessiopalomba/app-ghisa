package io.github.alessiopalomba.ghisa.model.dto;

import java.util.List;

/** What a program creation did, one item per requested day, in order. */
public record RoutineProgramDto(Long folderId, String folderTitle, List<RoutineProgramItemDto> results) {

    public RoutineProgramDto {
        results = List.copyOf(results);
    }
}
