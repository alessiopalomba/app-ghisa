package io.github.alessiopalomba.hevyinsights.model.dto;

/** How often a routine is done: its sessions and the average days between two of them ({@code null} for one session). */
public record RoutineGapDto(String routineId, String title, int sessions, Double averageGapDays) {
}