package io.github.alessiopalomba.ghisa.service.coach;

import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryAdviceDto;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;
import org.springframework.stereotype.Component;

/**
 * The last advice of each injury, given again while the request to Claude would be exactly the same (same data, same
 * day): asking twice costs once. In memory only: a restart asks again.
 */
@Component
public class AdviceMemo {

    private record Entry(String prompt, InjuryAdviceDto advice) {}

    private final Map<UUID, Entry> byInjury = new ConcurrentHashMap<>();

    public InjuryAdviceDto get(UUID injury, String prompt, Supplier<InjuryAdviceDto> ask) {
        Entry entry = byInjury.get(injury);
        if (entry != null && entry.prompt().equals(prompt)) {
            return entry.advice();
        }
        InjuryAdviceDto advice = ask.get();
        byInjury.put(injury, new Entry(prompt, advice));
        return advice;
    }
}
