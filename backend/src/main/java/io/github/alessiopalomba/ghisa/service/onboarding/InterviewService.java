package io.github.alessiopalomba.ghisa.service.onboarding;

import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.dto.onboarding.InterviewDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryInputDto;
import io.github.alessiopalomba.ghisa.model.profile.InjuryStatus;
import io.github.alessiopalomba.ghisa.repository.account.UserDataRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import io.github.alessiopalomba.ghisa.service.profile.InjuryService;
import io.github.alessiopalomba.ghisa.service.profile.ProfileService;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Saves the answers of the coach interview (ADR 0037): everything or nothing. */
@Service
public class InterviewService {

    private final ProfileService profiles;
    private final InjuryService injuries;
    private final UserDataRepository userData;
    private final CurrentUser currentUser;

    public InterviewService(
            ProfileService profiles, InjuryService injuries, UserDataRepository userData, CurrentUser currentUser) {
        this.profiles = profiles;
        this.injuries = injuries;
        this.userData = userData;
        this.currentUser = currentUser;
    }

    @Transactional
    public void confirm(InterviewDto interview) {
        if (interview.profile() == null) {
            throw new InvalidRequestException("Manca il profilo.");
        }
        // Two identical confirms at once take turns: the second finds what the first wrote.
        userData.lockUntilCommit(currentUser.id());
        profiles.save(interview.profile());
        InjuryInputDto told = interview.injury();
        if (told == null) {
            return;
        }
        injuries.list().stream()
                .filter(i -> i.status() != InjuryStatus.RESOLVED
                        && told.bodyArea() != null
                        && i.bodyArea().equalsIgnoreCase(told.bodyArea().strip()))
                .findFirst()
                .ifPresentOrElse(open -> injuries.update(open.id(), merged(open, told)), () -> injuries.create(told));
    }

    /** One open injury for each area: what is told now is added to it, nothing written before is lost. */
    private static InjuryInputDto merged(InjuryDto open, InjuryInputDto told) {
        Set<String> muscles = new LinkedHashSet<>(open.muscleGroups());
        if (told.muscleGroups() != null) {
            muscles.addAll(told.muscleGroups());
        }
        LocalDate since = told.startedOn() != null && told.startedOn().isBefore(open.startedOn())
                ? told.startedOn()
                : open.startedOn();
        return new InjuryInputDto(
                open.bodyArea(),
                told.kind(),
                open.description(),
                appended(open.currentCondition(), told.currentCondition()),
                open.status(),
                // Not List.copyOf: a null sent by the client is for the validator to refuse, not a crash.
                new ArrayList<>(muscles),
                since,
                open.estimatedRecoveryDays(),
                open.estimateSource());
    }

    private static String appended(String before, String now) {
        if (now == null || now.isBlank()) {
            return before;
        }
        if (before == null) {
            return now.strip();
        }
        return ("\n" + before + "\n").contains("\n" + now.strip() + "\n") ? before : before + "\n" + now.strip();
    }
}
