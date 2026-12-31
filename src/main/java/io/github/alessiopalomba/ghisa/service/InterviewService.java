package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.InjuryStatus;
import io.github.alessiopalomba.ghisa.model.dto.InjuryInputDto;
import io.github.alessiopalomba.ghisa.model.dto.InterviewDto;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Saves the answers of the coach interview (ADR 0037): everything or nothing. */
@Service
public class InterviewService {

    private final ProfileService profiles;
    private final InjuryService injuries;

    public InterviewService(ProfileService profiles, InjuryService injuries) {
        this.profiles = profiles;
        this.injuries = injuries;
    }

    @Transactional
    public void confirm(InterviewDto interview) {
        if (interview.profile() == null) {
            throw new InvalidRequestException("profile: missing");
        }
        profiles.save(interview.profile());
        InjuryInputDto injury = interview.injury();
        // A confirm sent again (the answer was lost) does not write the same injury twice.
        if (injury != null && !alreadyOpen(injury)) {
            injuries.create(injury);
        }
    }

    private boolean alreadyOpen(InjuryInputDto injury) {
        return injuries.list().stream()
                .anyMatch(i -> i.status() != InjuryStatus.RESOLVED
                        && injury.bodyArea() != null
                        && i.bodyArea().equalsIgnoreCase(injury.bodyArea().strip())
                        && i.startedOn().equals(injury.startedOn()));
    }
}
