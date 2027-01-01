package io.github.alessiopalomba.ghisa.model.dto.coach;

import java.util.List;
import org.jspecify.annotations.Nullable;

/** What still follows from a change; {@code followUp} is a further change that the one just applied caused. */
public record LinkedResultDto(
        List<LinkedChangeDto> items, @Nullable LinkedRequestDto followUp) {}
