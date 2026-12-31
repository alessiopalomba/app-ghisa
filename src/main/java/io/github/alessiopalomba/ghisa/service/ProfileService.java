package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.AthleteProfile;
import io.github.alessiopalomba.ghisa.model.dto.AthleteProfileDto;
import io.github.alessiopalomba.ghisa.repository.AthleteProfileRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import java.time.Clock;
import java.time.Year;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Reads, saves and deletes the signed-in user's athlete profile. */
@Service
public class ProfileService {

    private final AthleteProfileRepository profiles;
    private final CurrentUser currentUser;
    private final Clock clock;

    public ProfileService(AthleteProfileRepository profiles, CurrentUser currentUser, Clock clock) {
        this.profiles = profiles;
        this.currentUser = currentUser;
        this.clock = clock;
    }

    /** Empty, never missing, when nothing was saved yet. */
    @Transactional(readOnly = true)
    public AthleteProfileDto get() {
        return profiles.findById(currentUser.id()).map(AthleteProfile::toDto).orElse(AthleteProfileDto.EMPTY);
    }

    @Transactional
    public AthleteProfileDto save(AthleteProfileDto input) {
        validate(input);
        UUID user = currentUser.id();
        AthleteProfile profile = profiles.findById(user).orElseGet(() -> new AthleteProfile(user));
        profile.apply(input, clock.instant());
        return profiles.save(profile).toDto();
    }

    @Transactional
    public void delete() {
        profiles.findById(currentUser.id()).ifPresent(profiles::delete);
    }

    private void validate(AthleteProfileDto input) {
        number("birthYear", input.birthYear(), 1920, Year.now(clock).getValue() - 10);
        number("heightCm", input.heightCm(), 100, 250);
        number("trainingYears", input.trainingYears(), 0, 80);
        number("daysPerWeek", input.daysPerWeek(), 1, 7);
        number("minutesPerSession", input.minutesPerSession(), 15, 300);
        text("goal", input.goal(), 300);
        text("equipment", input.equipment(), 500);
        text("healthNotes", input.healthNotes(), 1000);
        text("preferences", input.preferences(), 1000);
        text("allergies", input.allergies(), 500);
        text("kitchen", input.kitchen(), 500);
        text("budget", input.budget(), 300);
        text("foodTastes", input.foodTastes(), 1000);
        if (input.trainingWeekdays() != null
                && !input.trainingWeekdays().stream().allMatch(d -> d != null && d >= 1 && d <= 7)) {
            throw new InvalidRequestException("trainingWeekdays: from 1 (Monday) to 7");
        }
    }

    private static void number(String name, Integer value, int min, int max) {
        if (value != null && (value < min || value > max)) {
            throw new InvalidRequestException(name + " must be between " + min + " and " + max);
        }
    }

    private static void text(String name, String value, int max) {
        if (value != null && value.length() > max) {
            throw new InvalidRequestException(name + " is longer than " + max + " characters");
        }
    }
}
