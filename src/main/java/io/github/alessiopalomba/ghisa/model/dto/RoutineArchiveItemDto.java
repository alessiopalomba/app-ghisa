package io.github.alessiopalomba.ghisa.model.dto;

/** One routine of an archived phase: its copy is always kept; {@code movedOnHevy} says whether Hevy has moved it, {@code message} why not. */
public record RoutineArchiveItemDto(String routineId, String title, boolean movedOnHevy, String message) {
}
