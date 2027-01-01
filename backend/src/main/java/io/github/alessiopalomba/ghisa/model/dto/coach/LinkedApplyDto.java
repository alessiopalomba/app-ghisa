package io.github.alessiopalomba.ghisa.model.dto.coach;

/** "Aggiorna" on one item: the change it came from, its id and the values that were shown. */
public record LinkedApplyDto(LinkedRequestDto change, String id, String from, String to) {}
