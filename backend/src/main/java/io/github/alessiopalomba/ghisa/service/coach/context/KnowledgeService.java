package io.github.alessiopalomba.ghisa.service.coach.context;

import io.github.alessiopalomba.ghisa.model.dto.coach.PrincipleDto;
import io.github.alessiopalomba.ghisa.model.onboarding.InterviewStep;
import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/** The curated knowledge base (ADR 0038): {@code knowledge.json}, every principle with its checked source. */
@Service
public class KnowledgeService {

    private final List<PrincipleDto> principles;

    KnowledgeService() throws IOException {
        try (InputStream in = new ClassPathResource("knowledge.json").getInputStream()) {
            principles =
                    List.copyOf(JsonMapper.builder().build().readValue(in, new TypeReference<List<PrincipleDto>>() {}));
        }
    }

    public List<PrincipleDto> all() {
        return principles;
    }

    public List<PrincipleDto> about(InterviewStep step) {
        return principles.stream().filter(p -> p.step() == step).toList();
    }
}
