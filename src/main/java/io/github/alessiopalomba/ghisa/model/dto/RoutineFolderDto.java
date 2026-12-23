package io.github.alessiopalomba.ghisa.model.dto;

/** A Hevy routine folder as stored: {@code index} is Hevy's order (null when Hevy gave none). */
public record RoutineFolderDto(long id, String title, Integer index) {
}
