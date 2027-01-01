package io.github.alessiopalomba.ghisa.service.plan;

import io.github.alessiopalomba.ghisa.model.dto.routines.StarterProgramDto;
import java.util.List;
import org.springframework.stereotype.Service;

/** The programme for who has no coach (ADR 0043). */
@Service
public class StarterProgramService {

    public StarterProgramDto propose() {
        return new StarterProgramDto("", "", List.of(), 0, List.of());
    }
}
